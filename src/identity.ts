/** The app uses device authorization. The extension uses the browser authorization redirect. */
export const githubIdentity = {
  system: "github",
  name: "GitHub",
  connectHosts: ["extension", "app"],
} as const;
