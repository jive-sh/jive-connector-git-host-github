import { GITHUB, type GitHubAddresses } from "../component/github/http/impl";
import { gitHubSystem } from "../component/github/system";

export { githubIdentity } from "../identity";
export { deviceRefusals as githubDeviceRefusals, verificationUrl as githubDeviceVerificationUrl } from "../component/github/signIn";
export type { GitHubToken } from "../component/github/http/interface";

/** Server-side GitHub OAuth for other GitHub-backed connectors. Each mount holds and seals its own credentials. */
export function githubAuthorization(addresses: () => GitHubAddresses = () => GITHUB) {
  const { refusals, startDevice, exchange, refresh, end, secretsOf, tokenOf } = gitHubSystem(addresses);
  return { refusals, startDevice, exchange, refresh, end, secretsOf, tokenOf };
}
