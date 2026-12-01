import { Effect, Option, Schema, pipe } from "effect";
import { EXPIRING_TOKEN_SCOPE, SCOPES } from "../../oauth-app";
import { decoded, succeeded, unexpected } from "./answers";
import { GitHubFailure } from "./failure";
import { GitHubHttp, type GitHubToken } from "./http/interface";

/** Exchanges the one-time code, renews the sealed credential, and ends this sign-in. */

export interface Credential {
  readonly blob: string;
  readonly expiresAt: number | null;
  readonly refreshable: boolean;
}

const ConnectBlob = Schema.fromJsonString(Schema.Union([
  Schema.Struct({ code: Schema.String, codeVerifier: Schema.String, redirectUri: Schema.String }),
  Schema.Struct({ deviceCode: Schema.String }),
]));

export const deviceRefusals = {
  pending: "GitHub is waiting for authorization.",
  slowDown: "GitHub asked for a longer polling interval.",
  denied: "GitHub authorization was declined.",
  expired: "The GitHub verification code expired.",
};

const deviceErrors = new Map<string, keyof typeof deviceRefusals>([
  ["authorization_pending", "pending"],
  ["slow_down", "slowDown"],
  ["access_denied", "denied"],
  ["expired_token", "expired"],
  ["token_expired", "expired"],
]);

const DeviceCode = Schema.fromJsonString(Schema.Struct({
  device_code: Schema.String,
  user_code: Schema.String,
  verification_uri: Schema.String,
  interval: Schema.Number,
  expires_in: Schema.Number,
}));

export const verificationUrl = "https://github.com/login/device";

export function* startDevice() {
  const http = yield* GitHubHttp;
  const startedAt = Date.now();
  const answer = yield* http.deviceCode([...SCOPES, EXPIRING_TOKEN_SCOPE].join(" "));
  const doing = "starting GitHub authorization";
  if (!succeeded(answer)) return yield* unexpected({ answer, doing });
  const grant = yield* decoded({ schema: DeviceCode, answer, doing });
  if (grant.verification_uri !== verificationUrl || !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(grant.user_code)
    || !/^[A-Za-z0-9_-]{1,128}$/.test(grant.device_code)
    || !Number.isSafeInteger(grant.interval) || grant.interval < 1 || grant.interval > 900
    || !Number.isSafeInteger(grant.expires_in) || grant.expires_in < 1 || grant.expires_in > 900) {
    return yield* new GitHubFailure({ message: "GitHub returned an invalid device authorization request." });
  }
  return {
    userCode: grant.user_code, deviceCode: grant.device_code,
    expiresAt: startedAt + grant.expires_in * 1000,
    intervalMs: grant.interval * 1000,
  };
}

const StoredToken = Schema.fromJsonString(Schema.Struct({ accessToken: Schema.String, refreshToken: Schema.NullOr(Schema.String) }));

/** GitHub answers 200 for a refused exchange too, with `error` in the body. */
const TokenAnswer = Schema.fromJsonString(Schema.Struct({
  access_token: Schema.optionalKey(Schema.String),
  token_type: Schema.optionalKey(Schema.String),
  scope: Schema.optionalKey(Schema.String),
  expires_in: Schema.optionalKey(Schema.Number),
  refresh_token: Schema.optionalKey(Schema.String),
  error: Schema.optionalKey(Schema.String),
}));

const User = Schema.fromJsonString(Schema.Struct({ id: Schema.Number, login: Schema.String }));

const namesOf = (scope: string): ReadonlyArray<string> => scope.split(/[\s,]+/).filter((name) => name !== "" && name !== EXPIRING_TOKEN_SCOPE);

const sameScopes = (scope: string): boolean => {
  const given = new Set(namesOf(scope));
  return given.size === SCOPES.length && SCOPES.every((name) => given.has(name));
};

/** The token GitHub's own calls carry, out of a sealed blob. A blob this connector didn't write holds none. */
export const tokenOf = (blob: string): GitHubToken => pipe(
  Schema.decodeUnknownOption(StoredToken)(blob),
  Option.getOrElse((): GitHubToken => ({ accessToken: "", refreshToken: null })),
);

/** Every secret in the token. Never an empty text, which every answer would hold. */
export const secretsOf = ({ accessToken, refreshToken }: GitHubToken): ReadonlyArray<string> =>
  [accessToken, refreshToken].filter((secret): secret is string => secret !== null && secret !== "");

/** Ends this one token at GitHub. One already ended is fine. */
export function* endToken(token: GitHubToken): Effect.fn.Return<void, GitHubFailure, GitHubHttp> {
  const http = yield* GitHubHttp;
  const answer = yield* http.endToken(token);
  if (!succeeded(answer) && answer.status !== 404 && answer.status !== 422) return yield* unexpected({ answer, doing: "ending the token" });
}

/** Asks the token endpoint, and keeps a token only when it has exactly the scopes asked for. */
function* askForToken(input: { readonly doing: string } & (
  { readonly form: Readonly<Record<string, string>> } | { readonly deviceCode: string }
)): Effect.fn.Return<{ readonly token: GitHubToken; readonly credential: Credential }, GitHubFailure, GitHubHttp> {
  const { doing } = input;
  const http = yield* GitHubHttp;
  // Measured before the request, so the expiry is never later than GitHub's.
  const askedAt = Date.now();
  const answer = yield* ("deviceCode" in input ? http.deviceToken(input.deviceCode) : http.oauthToken(input.form));
  if (!succeeded(answer)) return yield* new GitHubFailure({ message: `${doing}: GitHub answered ${answer.status}` });
  const body = yield* decoded({ schema: TokenAnswer, answer, doing });
  if ("deviceCode" in input && body.error !== undefined) {
    const code = deviceErrors.get(body.error);
    if (code !== undefined) return yield* new GitHubFailure({ message: deviceRefusals[code], code });
  }
  if (body.error !== undefined || body.access_token === undefined || body.token_type?.toLowerCase() !== "bearer") {
    return yield* new GitHubFailure({ message: `${doing}: GitHub refused (${body.error ?? "no token in its answer"}); connect GitHub again` });
  }
  const token = { accessToken: body.access_token, refreshToken: body.refresh_token ?? null };
  if (!sameScopes(body.scope ?? "")) {
    yield* Effect.ignore(Effect.gen(() => endToken(token)));
    return yield* new GitHubFailure({ message: `${doing}: GitHub gave the scopes "${namesOf(body.scope ?? "").join(" ")}" where "${SCOPES.join(" ")}" were asked for, so the token was ended` });
  }
  return {
    token,
    credential: {
      blob: JSON.stringify(token),
      expiresAt: body.expires_in === undefined ? null : askedAt + body.expires_in * 1000,
      refreshable: body.refresh_token !== undefined,
    },
  };
}

export function* exchange({ blob }: { readonly blob: string }): Effect.fn.Return<
  { readonly credential: Credential; readonly account: { readonly id: string; readonly name: string } },
  GitHubFailure,
  GitHubHttp
> {
  const doing = "connecting GitHub";
  const maybeBrought = Schema.decodeUnknownOption(ConnectBlob)(blob);
  if (Option.isNone(maybeBrought)) return yield* new GitHubFailure({ message: `${doing}: what the connect code brought isn't a GitHub sign-in` });
  const brought = maybeBrought.value;
  const { token, credential } = yield* askForToken("deviceCode" in brought
    ? { deviceCode: brought.deviceCode, doing }
    : { form: { code: brought.code, code_verifier: brought.codeVerifier, redirect_uri: brought.redirectUri }, doing });
  const http = yield* GitHubHttp;
  const account = yield* pipe(
    Effect.gen(function* () {
      const answer = yield* http.api({ token, method: "GET", path: ["user"] });
      if (!succeeded(answer)) return yield* unexpected({ answer, doing });
      return yield* decoded({ schema: User, answer, doing });
    }),
    // A connection is stored only with its account, so a token whose account can't be read isn't left behind.
    Effect.tapError(() => Effect.ignore(Effect.gen(() => endToken(token)))),
  );
  return { credential, account: { id: String(account.id), name: account.login } };
}

export function* refresh({ blob }: { readonly blob: string }): Effect.fn.Return<Credential, GitHubFailure, GitHubHttp> {
  const doing = "renewing the GitHub sign-in";
  const refreshToken = pipe(Schema.decodeUnknownOption(StoredToken)(blob), Option.match({ onNone: () => null, onSome: (stored) => stored.refreshToken }));
  if (refreshToken === null) return yield* new GitHubFailure({ message: `${doing}: the credential has no refresh token` });
  const { credential } = yield* askForToken({ form: { grant_type: "refresh_token", refresh_token: refreshToken }, doing });
  return credential;
}
