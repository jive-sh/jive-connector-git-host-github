import { Effect, Layer, pipe } from "effect";
import { githubIdentity } from "../../identity";
import { GitHubFailure } from "./failure";
import { gitHubHttpLayer, type GitHubAddresses } from "./http/impl";
import type { GitHubHttp, GitHubToken } from "./http/interface";
import * as organizations from "./organizations";
import * as repositories from "./repositories";
import * as signIn from "./signIn";
import { commitSource, dispatchLockPreparation, sourceWriteAccess, type SourceCommit } from "./sourceCommit";

const NO_NARROWER_CREDENTIAL = "GitHub makes no narrower credential from this sign-in; a job fetches source by repositories.archiveLink";
const PIN_UNSUPPORTED = "This GitHub connector cannot perform resource operations using an immutable ID grant";

/**
 * GitHub as a connector's system: what `defineConnector` runs, each function after the grant it needs was checked. The
 * token is only ever in memory, and no function answers with it.
 */
export const gitHubSystem = (addresses: () => GitHubAddresses) => {
  const run = <A>(step: () => Effect.fn.Return<A, GitHubFailure, GitHubHttp>): Effect.Effect<A, GitHubFailure> => pipe(Effect.gen(step), Effect.provide(Layer.suspend(() => gitHubHttpLayer(addresses()))));
  const byName = <Input, A>(step: (input: Input) => Effect.fn.Return<A, GitHubFailure, GitHubHttp>) =>
    (input: Input & { readonly immutableIds: ReadonlyArray<string> | null }): Effect.Effect<A, GitHubFailure> =>
      input.immutableIds === null
        ? run(() => step(input))
        : Effect.fail(new GitHubFailure({ message: PIN_UNSUPPORTED }));
  return {
    system: githubIdentity.system,
    refusals: signIn.deviceRefusals,
    startDevice: () => run(signIn.startDevice),
    exchange: (input: { readonly blob: string }) => run(() => signIn.exchange(input)),
    refresh: (input: { readonly blob: string }) => run(() => signIn.refresh(input)),
    end: (input: { readonly token: GitHubToken }) => run(() => signIn.endToken(input.token)),
    secretsOf: (token: GitHubToken): ReadonlyArray<string> => signIn.secretsOf(token),
    tokenOf: (blob: string): GitHubToken => signIn.tokenOf(blob),
    issue: () => Effect.succeed({ status: "refused" as const, reason: NO_NARROWER_CREDENTIAL }),
    resources: {
      organization: {
        create: byName(organizations.create),
        get: byName(organizations.get),
        list: byName(organizations.list),
        update: byName(organizations.update),
        remove: byName(organizations.remove),
      },
      repository: {
        create: byName(repositories.create),
        get: byName(repositories.get),
        list: byName(repositories.list),
        update: byName(repositories.update),
        remove: byName(repositories.remove),
        archiveLink: (input: Parameters<typeof repositories.archiveLink>[0]) => run(() => repositories.archiveLink(input)),
        sourceWriteAccess: (input: Parameters<typeof sourceWriteAccess>[0]) => run(() => sourceWriteAccess(input)),
        dispatchLockPreparation: (input: Parameters<typeof dispatchLockPreparation>[0]) => run(() => dispatchLockPreparation(input)),
        commitSource: (input: SourceCommit) => run(() => commitSource(input)),
      },
    },
  };
};
