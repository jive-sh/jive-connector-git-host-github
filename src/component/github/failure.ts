import { Data } from "effect";

/** GitHub couldn't be reached, or refused. The message is what a caller reads: it never carries a credential. */
export class GitHubFailure extends Data.TaggedError("SystemFailure")<{ readonly message: string; readonly code?: string }> {}
