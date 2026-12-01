import { Schema, type Effect } from "effect";
import { decoded, reasonOf, succeeded, unexpected } from "./answers";
import type { GitHubFailure } from "./failure";
import { GitHubHttp, type GitHubAnswer, type GitHubToken } from "./http/interface";
import type { RepositoryName } from "./names";

/**
 * A default branch nobody may force-push or delete, administrators included. It is a repository ruleset with nobody on
 * its bypass list: it adds to what a repository already has, while branch protection's one PUT replaces all of it.
 */

const RULESET_NAME = "protect default branch";
/** GitHub's rule types for the two protections. */
const RULES = ["deletion", "non_fast_forward"] as const;

const BranchRules = Schema.fromJsonString(Schema.Array(Schema.Struct({ type: Schema.String, ruleset_id: Schema.optionalKey(Schema.Number) })));
/** `bypass_actors` is only in the answer to someone who may change the ruleset. */
const Ruleset = Schema.fromJsonString(Schema.Struct({ enforcement: Schema.String, bypass_actors: Schema.optionalKey(Schema.Array(Schema.Unknown)) }));
const BranchProtection = Schema.fromJsonString(Schema.Struct({
  enforce_admins: Schema.Struct({ enabled: Schema.Boolean }),
  allow_force_pushes: Schema.Struct({ enabled: Schema.Boolean }),
  allow_deletions: Schema.Struct({ enabled: Schema.Boolean }),
}));

export interface ProtectedBranch {
  readonly token: GitHubToken;
  readonly repository: RepositoryName;
  readonly branch: string;
}

function* ask(input: { readonly token: GitHubToken; readonly path: ReadonlyArray<string>; readonly query?: Readonly<Record<string, string>> }): Effect.fn.Return<GitHubAnswer, GitHubFailure, GitHubHttp> {
  const http = yield* GitHubHttp;
  return yield* http.api({ ...input, method: "GET" });
}

/** A plan without the feature ("Upgrade to GitHub Pro or make this repository public"), not any other 403. */
export const isPlanRefusal = (answer: GitHubAnswer): boolean => answer.status === 403 && /\bupgrade\b/i.test(reasonOf(answer));

/** Such a plan, or a branch with no protection, protects nothing. Any other refusal says nothing either way. */
const protectsNothing = (answer: GitHubAnswer): boolean => answer.status === 404 || isPlanRefusal(answer);

function* rulesetsProtect({ token, repository: { owner, name }, branch }: ProtectedBranch): Effect.fn.Return<boolean, GitHubFailure, GitHubHttp> {
  const doing = "reading the branch's rules";
  const answer = yield* ask({ token, path: ["repos", owner, name, "rules", "branches", branch], query: { per_page: "100" } });
  if (protectsNothing(answer)) return false;
  if (!succeeded(answer)) return yield* unexpected({ answer, doing });
  const rules = yield* decoded({ schema: BranchRules, answer, doing });
  const candidates = new Set(rules.flatMap((rule) => RULES.some((type) => type === rule.type) && rule.ruleset_id !== undefined ? [rule.ruleset_id] : []));
  const withoutBypass = new Set<number>();
  for (const id of candidates) {
    const ruleset = yield* ask({ token, path: ["repos", owner, name, "rulesets", String(id)] });
    if (protectsNothing(ruleset)) continue;
    if (!succeeded(ruleset)) return yield* unexpected({ answer: ruleset, doing });
    const { enforcement, bypass_actors } = yield* decoded({ schema: Ruleset, answer: ruleset, doing });
    if (enforcement === "active" && bypass_actors !== undefined && bypass_actors.length === 0) withoutBypass.add(id);
  }
  return RULES.every((type) => rules.some((rule) => rule.type === type && rule.ruleset_id !== undefined && withoutBypass.has(rule.ruleset_id)));
}

function* branchProtectionProtects({ token, repository: { owner, name }, branch }: ProtectedBranch): Effect.fn.Return<boolean, GitHubFailure, GitHubHttp> {
  const doing = "reading the branch's protection";
  const answer = yield* ask({ token, path: ["repos", owner, name, "branches", branch, "protection"] });
  if (protectsNothing(answer)) return false;
  if (!succeeded(answer)) return yield* unexpected({ answer, doing });
  const protection = yield* decoded({ schema: BranchProtection, answer, doing });
  return protection.enforce_admins.enabled && !protection.allow_force_pushes.enabled && !protection.allow_deletions.enabled;
}

/** Whether GitHub refuses a force push to the branch and its deletion, to administrators too. */
export function* isProtected(target: ProtectedBranch): Effect.fn.Return<boolean, GitHubFailure, GitHubHttp> {
  if (yield* rulesetsProtect(target)) return true;
  return yield* branchProtectionProtects(target);
}

export type Protected = { readonly status: "protected" } | { readonly status: "refused"; readonly reason: string };

/** Protects the default branch unless it already is, and reads the result back rather than trusting the answer. */
export function* protect(target: ProtectedBranch): Effect.fn.Return<Protected, GitHubFailure, GitHubHttp> {
  if (yield* isProtected(target)) return { status: "protected" };
  const { token, repository: { owner, name } } = target;
  const http = yield* GitHubHttp;
  const answer = yield* http.api({
    token,
    method: "POST",
    path: ["repos", owner, name, "rulesets"],
    body: {
      name: RULESET_NAME,
      target: "branch",
      enforcement: "active",
      bypass_actors: [],
      conditions: { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] } },
      rules: RULES.map((type) => ({ type })),
    },
  });
  if (answer.status === 403 || answer.status === 404 || answer.status === 422) {
    return { status: "refused", reason: `GitHub refused to protect ${owner}/${name}'s default branch: ${reasonOf(answer)}` };
  }
  if (!succeeded(answer)) return yield* unexpected({ answer, doing: "protecting the default branch" });
  return (yield* isProtected(target))
    ? { status: "protected" }
    : { status: "refused", reason: `GitHub accepted the rules, but ${owner}/${name}'s default branch isn't protected by them` };
}
