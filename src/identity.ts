import type { ConnectorIdentity } from "jive-abstract-connector";

/** The app uses device authorization. The extension uses the browser authorization redirect. */
export const githubIdentity = {
  system: "github",
  name: "GitHub",
  connectHosts: ["extension", "app"],
  connect: { inputs: [], steps: [{ kind: "device-code" }, { kind: "done" }] },
} as const satisfies ConnectorIdentity & { readonly connectHosts: ReadonlyArray<string> };
