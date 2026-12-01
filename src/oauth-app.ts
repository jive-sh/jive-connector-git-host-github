/**
 * The GitHub CLI's OAuth app, as cli/cli's internal/authflow/flow.go publishes it ("safe to be embedded in version
 * control"): https://github.com/cli/cli/blob/trunk/internal/authflow/flow.go. The consent page names "GitHub CLI".
 */
export const OAUTH_CLIENT_ID = "178c6fc778ccc68e1d6a";
export const OAUTH_CLIENT_SECRET = "34ddeff2b558a23d38fba8a6de74f086ede1cc0b";

/**
 * Everything a connection may do at GitHub. `repositories.remove` and `organizations.create` would need more, and
 * answer with a page for a person instead.
 */
export const SCOPES: ReadonlyArray<string> = ["repo", "read:org"];

/** Asks GitHub for an 8-hour token with a refresh token. GitHub doesn't count it among the scopes it grants. */
export const EXPIRING_TOKEN_SCOPE = "offline_access";
