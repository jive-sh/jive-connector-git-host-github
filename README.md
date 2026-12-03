# jive-connector-git-host-github

Connects a GitHub account to [Jive](https://jive.sh) and lets an organization's pipelines and workflows use it without
ever holding it. It is a [Convex component](https://docs.convex.dev/components): the component keeps the account's
token sealed, and every use of it is one function call, checked against a grant before GitHub is asked anything.

A pipeline that needs GitHub usually gets a personal access token in a secret, which every job that can read the secret
can use for everything the token can do. Here a job gets no GitHub credential at all. It asks for one operation on one
repository, the component does it, and a job without a grant for that operation on that repository is refused.

```ts
// An installing app's function: the source of one repository at one commit, for a job allowed to read it.
const link = await ctx.runAction(components.gitHostGithub.repositories.archiveLink, {
  connection, // from connection.connect
  caller: { holder: "repository:1234", organization }, // who asks and for which organization, as the app verified both
  id: "acme/site",
  ref: "refs/heads/main",
});
// { status: "issued", url: "https://codeload.github.com/acme/site/legacy.tar.gz/...", expiresAt: 1796067600000 }
// { status: "refused", reason: "repository:1234 has no grant of \"read\" on the repository \"acme/site\"" }
```

It implements the git-host provider of
[jive-abstract-connector-git-host](https://github.com/jive-sh/jive-abstract-connector-git-host), where the functions'
arguments and answers are declared. What checks grants and seals the token is
[jive-abstract-connector](https://github.com/jive-sh/jive-abstract-connector).

## Install it

Import `githubIdentity` from the package root for the system, display name, and available connect hosts. The browser extension uses the OAuth redirect. The app uses device authorization.

```ts
// convex/convex.config.ts
import { defineApp } from "convex/server";
import { v } from "convex/values";
import gitHostGithub from "jive-connector-git-host-github/convex.config.js";

const app = defineApp({ env: { CONNECTION_KEY: v.optional(v.string()) } });
app.use(gitHostGithub, { env: { CONNECTION_KEY: app.env.CONNECTION_KEY } });
export default app;
```

`CONNECTION_KEY` is `<version>:<base64 of 32 random bytes>`. Without a usable one nothing connects.

An app can set the component environment variable `REQUIRE_ACCOUNT_ACTIVATION` to `"true"` to stage a migration
from one account per organization. A same-account reconnect keeps its connection ID. Before enabling additional
accounts with `connection.activateAdditionalAccounts`, pin existing bindings to their connection IDs. Use
`connection.forOrganization` to list connections and pass a selected connection ID to resource calls.

## What a connection can do

The sign-in asks GitHub for two scopes, `repo` and `read:org`, and a token that comes back with any others, or fewer,
is ended instead of kept.

| | What it does at GitHub | Permission |
| --- | --- | --- |
| `repositories.create` | Creates the repository, names its default branch, and protects that branch | `provision` |
| `repositories.get`, `list` | Reads it, and whether its default branch is protected | `read` |
| `repositories.archiveLink` | Answers the address a ref's source downloads from, good for five minutes when the repository is private. For an immutable read grant, pass `pin: { repositoryImmutableId, ownerImmutableId }` and a full commit SHA in `ref`. | `read` |
| `repositories.commitSource` | Appends one commit of whole files to the default branch, only while that branch's head is still `expectedHead` (`conflict` otherwise) and only for the repository and owner GitHub ids the grant pins | `write-source`, pinned |
| `repositories.update` | Renames it, changes its visibility, protects its default branch | `administer` |
| `repositories.remove` | Nothing: answers `personNeeded` with its settings page. Deleting needs a scope no connection asks for | `administer` |
| `organizations.get`, `list` | Reads the organizations the account belongs to | `read` |
| `organizations.create`, `remove` | Nothing: answers `personNeeded` with GitHub's page. GitHub creates organizations only in a browser | `administer` |
| `connection.issue` | Refuses. GitHub can't make a narrower token from this sign-in, and the connection's own token is given to nobody | |

**A protected default branch** refuses force pushes and deletion to everyone, administrators included. It is a
repository ruleset with nobody on its bypass list, which adds to the rules a repository already has. GitHub's free
organization plan doesn't protect a private repository, so creating one there is refused before anything is created.

**An id is `owner/name`, and GitHub ignores its case.** A renamed repository's old name is missing, although GitHub
itself would redirect it. Each repository result includes GitHub's numeric repository ID as `immutableId`.
The connector refuses resource calls that rely on a grant pinned to an immutable ID. Its GitHub operations use names,
and a name can move to another resource between calls. A separate grant allowing the name still permits the operation.

## Connecting an account

`src/connect` runs in the Jive extension, which needs one permission for it: `http://127.0.0.1:51739/*`, where GitHub
sends the browser back and where nothing listens. It opens GitHub's own sign-in page, and the person makes the one decision
there. It brings back GitHub's one-time code and never a token: the component exchanges the code, so the token first
exists sealed inside the component. The code is useless without the PKCE verifier sent with it.

One sign-in serves the eligible Jive organizations the account owns. Each organization has its own reach and grants.
Disconnecting an organization removes its access and grants. The shared credential remains sealed for the account.

The sign-in is the GitHub CLI's OAuth app, so **GitHub's page says "GitHub CLI", not Jive**, and:

- An account that already authorized the GitHub CLI isn't asked again. The sign-in always asks for GitHub's account
  picker, so choosing the account is the click.
- An organization's restriction on third-party OAuth apps doesn't apply to it, because it is GitHub's own app.
- Ending the GitHub CLI's authorization on GitHub's settings page ends this connection and every `gh` sign-in of that
  person. `connection.disconnect` detaches the requesting organization when the sign-in is shared.
- GitHub keeps ten tokens for each account, app and set of scopes. The connection's is in a set of its own, because
  `gh` also asks for `gist`.

Connect with it only an account whose owner knows it is Jive signing in.

Where GitHub gives an expiring token, it lasts eight hours, and the component renews it with a refresh token that
works once and ends after six months without use.

## Open questions

- Whether ending an access token also ends the refresh token it came with. GitHub's documentation doesn't say;
  `connection.disconnect` deletes both from the component.
- What GitHub shows after the account picker to an account that authorized the GitHub CLI for more scopes. Its
  documentation says no consent page; nobody has run it yet.

## Work on it

- `bun run codegen` regenerates `src/component/_generated` against a local Convex backend. Commit the result.
- `bun run jive:cicd:build` builds the package and checks it implements the contract; `bun run jive:cicd:audit` pushes
  `example/convex` to a local backend and runs the tests, which use a fake GitHub and no account.
- A push to `main` publishes the version in `package.json`.
