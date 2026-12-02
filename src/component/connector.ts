import { defineConnector } from "jive-abstract-connector";
import { gitHost } from "jive-abstract-connector-git-host";
import { GITHUB } from "./github/http/impl";
import type { GitHubToken } from "./github/http/interface";
import { gitHubSystem } from "./github/system";

/** GitHub behind `defineConnector`'s check of the grant and the connection's reach, which every function here goes through. */
export const github = gitHubSystem(() => ({ api: process.env["GITHUB_API_URL"] ?? GITHUB.api, web: process.env["GITHUB_WEB_URL"] ?? GITHUB.web }));

export const connector: ReturnType<typeof defineConnector<readonly [typeof gitHost], GitHubToken>> = defineConnector({
  providers: [gitHost],
  system: github,
  requireAccountActivation: () => process.env["REQUIRE_ACCOUNT_ACTIVATION"] === "true",
});
