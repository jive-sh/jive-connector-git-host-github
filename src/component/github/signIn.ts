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

const ConnectBlob = Schema.fromJsonString(Schema.Struct({ code: Schema.String, codeVerifier: Schema.String, redirectUri: Schema.String }));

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
function* askForToken({ form, doing }: {
  readonly form: Readonly<Record<string, string>>;
  readonly doing: string;
}): Effect.fn.Return<{ readonly token: GitHubToken; readonly credential: Credential }, GitHubFailure, GitHubHttp> {
  const http = yield* GitHubHttp;
  // Measured before the request, so the expiry is never later than GitHub's.
  const askedAt = Date.now();
  const answer = yield* http.oauthToken(form);
  if (!succeeded(answer)) return yield* new GitHubFailure({ message: `${doing}: GitHub answered ${answer.status}` });
  const body = yield* decoded({ schema: TokenAnswer, answer, doing });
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
  const { code, codeVerifier, redirectUri } = maybeBrought.value;
  const { token, credential } = yield* askForToken({ form: { code, code_verifier: codeVerifier, redirect_uri: redirectUri }, doing });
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
