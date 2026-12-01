import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { convexTest, type TestConvex } from "convex-test";
import { makeFunctionReference } from "convex/server";
import schema from "../src/component/schema";
import { CODE, FakeGitHub, REDIRECT, VERIFIER } from "./fake-github";

/** The component's own functions on an in-memory Convex: the check in front of GitHub, and GitHub behind it. */

const modules = {
  "/convex/_generated/api.js": async () => ({}),
  "/convex/connection.ts": () => import("../src/component/connection"),
  "/convex/organizations.ts": () => import("../src/component/organizations"),
  "/convex/repositories.ts": () => import("../src/component/repositories"),
};
const ENVIRONMENT = ["CONNECTION_KEY", "GITHUB_API_URL", "GITHUB_WEB_URL"] as const;
const before = new Map(ENVIRONMENT.map((name) => [name, process.env[name]]));
const JOB = { holder: "repository:1", organization: "org" };
const BROUGHT = JSON.stringify({ code: CODE, codeVerifier: VERIFIER, redirectUri: REDIRECT });

let github: FakeGitHub;
let t: TestConvex<typeof schema>;
let connection: string;

const run = (name: string, args: Record<string, unknown>) => t.action(makeFunctionReference<"action">(name), args);
const allow = (grants: ReadonlyArray<{ readonly instance: string; readonly permission: string; readonly resourceType?: string; readonly immutableId?: string }>) =>
  t.mutation(makeFunctionReference<"mutation">("connection:allow"), { connection, organization: "org", holder: JOB.holder, grants: grants.map((grant) => ({ resourceType: "repository", ...grant })) });

beforeEach(async () => {
  github?.stop();
  github = new FakeGitHub();
  process.env["CONNECTION_KEY"] = `1:${btoa(String.fromCharCode(...new Uint8Array(32).fill(7)))}`;
  process.env["GITHUB_API_URL"] = github.address;
  process.env["GITHUB_WEB_URL"] = github.address;
  t = convexTest(schema, modules);
  const answer = await run("connection:connectShared", {
    owner: "owner",
    uses: [{ organization: "org", reach: ["acme"] }, { organization: "org2", reach: ["freebies"] }],
    blob: BROUGHT,
  });
  if (answer.status !== "connected") throw new Error(JSON.stringify(answer));
  connection = answer.connection;
  github.seen = [];
});
afterAll(() => {
  github?.stop();
  for (const [name, value] of before) if (value === undefined) delete process.env[name]; else process.env[name] = value;
});

describe("a job", () => {
  test("with a read grant gets an archive link for that repository, and no other", async () => {
    github.add({ owner: "acme", name: "site" });
    github.add({ owner: "acme", name: "other" });
    await allow([{ instance: "acme/site", permission: "read" }]);
    const link = (id: string) => run("repositories:archiveLink", { connection, caller: JOB, id, ref: "main" });
    expect(await link("Acme/Site")).toMatchObject({ status: "issued" });
    github.seen = [];
    expect(await link("acme/other")).toMatchObject({ status: "refused" });
    expect(github.seen).toEqual([]);
  });

  test("with no grant gets nothing from any function, and GitHub isn't asked", async () => {
    github.add({ owner: "acme", name: "site" });
    for (const [name, args] of [
      ["repositories:create", { spec: { organization: "acme", name: "new", visibility: "public", defaultBranch: "main" } }],
      ["repositories:get", { id: "acme/site" }],
      ["repositories:list", { parent: { organization: "acme" } }],
      ["repositories:update", { id: "acme/site", changes: { name: "x" } }],
      ["repositories:remove", { id: "acme/site" }],
      ["repositories:archiveLink", { id: "acme/site", ref: "main" }],
      ["organizations:get", { id: "acme" }],
      ["organizations:list", { parent: {} }],
    ] as const) expect(await run(name, { connection, caller: JOB, ...args })).toMatchObject({ status: "refused" });
    expect(github.seen).toEqual([]);
  });

  test("that may provision can't make a repository public or rename it", async () => {
    github.add({ owner: "acme", name: "site", visibility: "private" });
    await allow([{ instance: "*", permission: "provision" }, { instance: "*", permission: "read" }]);
    for (const changes of [{ visibility: "public" }, { name: "other" }]) {
      expect(await run("repositories:update", { connection, caller: JOB, id: "acme/site", changes })).toMatchObject({ status: "refused" });
    }
    expect(github.requests("PATCH")).toEqual([]);
  });

  test("gets no credential", async () => {
    await allow([{ instance: "acme/site", permission: "read" }]);
    expect(await run("connection:issue", {
      connection, caller: JOB, grant: { resourceType: "repository", instance: "acme/site", permission: "read" },
      job: { repository: { id: "1", owner: "acme", name: "site" }, environment: "latest", step: "build", idToken: null },
    })).toMatchObject({ status: "refused" });
    expect(github.seen).toEqual([]);
  });

  test("with every grant acts in no organization outside the connection's reach", async () => {
    github.add({ owner: "freebies", name: "site" });
    await allow([{ instance: "*", permission: "read" }, { instance: "*", permission: "provision" }, { instance: "*", permission: "administer" }]);
    expect(await run("repositories:archiveLink", { connection, caller: JOB, id: "freebies/site", ref: "main" })).toMatchObject({ status: "refused" });
    expect(await run("repositories:create", { connection, caller: JOB, spec: { organization: "freebies", name: "new", visibility: "public", defaultBranch: "main" } })).toMatchObject({ status: "refused" });
    expect(github.seen).toEqual([]);
  });

  test("provisions a protected repository", async () => {
    await allow([{ instance: "acme/new", permission: "provision" }]);
    expect(await run("repositories:create", { connection, caller: JOB, spec: { organization: "acme", name: "new", visibility: "public", defaultBranch: "main" } }))
      .toMatchObject({ status: "ready", resource: { id: "acme/new", protected: true } });
  });
});

describe("immutable ID grants", () => {
  const link = () => run("repositories:archiveLink", { connection, caller: JOB, id: "acme/site", ref: "main" });

  test("refuses a pinned archive or update even when the repository ID matches", async () => {
    const { id } = github.add({ owner: "acme", name: "site" });
    await allow([
      { instance: "acme/site", permission: "read", immutableId: String(id) },
      { instance: "acme/site", permission: "administer", immutableId: String(id) },
    ]);
    for (const answer of [
      await link(),
      await run("repositories:update", { connection, caller: JOB, id: "acme/site", changes: { protected: true } }),
    ]) {
      expect(answer).toMatchObject({ status: "refused", reason: expect.stringContaining("immutable ID grant") });
    }
    expect(github.seen).toEqual([]);
  });

  test("an unpinned grant permits the name even alongside a stale pin", async () => {
    github.add({ owner: "acme", name: "site" });
    await allow([
      { instance: "acme/site", permission: "read", immutableId: "999" },
      { instance: "acme/site", permission: "read" },
    ]);
    expect((await link()).status).toBe("issued");
  });

  test("refuses a pinned organization read before querying GitHub", async () => {
    await allow([{ resourceType: "organization", instance: "acme", permission: "read", immutableId: "999" }]);
    const answer = await run("organizations:get", { connection, caller: JOB, id: "acme" });
    expect(answer).toMatchObject({ status: "refused", reason: expect.stringContaining("immutable ID grant") });
    expect(github.seen).toEqual([]);
  });
});

test("another organization's caller holding the same grant gets nothing, and GitHub isn't asked", async () => {
  github.add({ owner: "acme", name: "site" });
  await allow([{ instance: "acme/site", permission: "read" }]);
  expect(await run("repositories:get", { connection, caller: { ...JOB, organization: "other" }, id: "acme/site" })).toMatchObject({ status: "refused" });
  expect(github.seen).toEqual([]);
});

describe("the credential", () => {
  test("is sealed at rest, and in no function's answer", async () => {
    const stored = await t.run(async (ctx) => await ctx.db.query("connections").collect());
    expect(JSON.stringify(stored)).not.toContain("issued-token");
    expect(JSON.stringify(stored)).not.toContain("refresh-token");
    expect(JSON.stringify(await t.query(makeFunctionReference<"query">("connection:status"), { connection, organization: "org" }))).not.toContain("token");
  });

  test("due to end is renewed once, whoever asks at the same time", async () => {
    github.add({ owner: "acme", name: "site" });
    await allow([{ instance: "acme/site", permission: "read" }]);
    await t.run(async (ctx) => { for (const one of await ctx.db.query("connections").collect()) await ctx.db.patch(one._id, { expiresAt: Date.now() + 1000 }); });
    const answers = await Promise.all(["main", "v1", "v2"].map((ref) => run("repositories:archiveLink", { connection, caller: JOB, id: "acme/site", ref })));
    expect(answers.map(({ status }) => status)).toEqual(["issued", "issued", "issued"]);
    expect(github.requests("POST")).toEqual(["/login/oauth/access_token"]);
  });

  test("one organization can disconnect without ending the other organization's sign-in", async () => {
    github.add({ owner: "freebies", name: "site" });
    await t.mutation(makeFunctionReference<"mutation">("connection:allow"), {
      connection, organization: "org2", holder: JOB.holder,
      grants: [{ resourceType: "repository", instance: "freebies/site", permission: "read" }],
    });
    expect(await run("connection:disconnect", { connection, organization: "org" })).toMatchObject({ status: "disconnected" });
    expect(github.requests("DELETE")).toEqual([]);
    const caller = { ...JOB, organization: "org2" };
    expect(await run("repositories:archiveLink", { connection, caller, id: "freebies/site", ref: "main" })).toMatchObject({ status: "issued" });
    expect(await run("connection:disconnect", { connection, organization: "org2" })).toMatchObject({ status: "disconnected" });
    expect(await run("repositories:archiveLink", { connection, caller, id: "freebies/site", ref: "main" })).toMatchObject({ status: "refused" });
  });

  test("a refused renewal releases its lock through the component's exported mutation", async () => {
    github.add({ owner: "acme", name: "site" });
    await allow([{ instance: "acme/site", permission: "read" }]);
    await t.run(async (ctx) => {
      for (const one of await ctx.db.query("connections").collect()) await ctx.db.patch(one._id, { expiresAt: Date.now() + 1000 });
    });
    github.grantedScope = "repo,read:org,delete_repo";
    const answer = await run("repositories:archiveLink", { connection, caller: JOB, id: "acme/site", ref: "main" });
    expect(answer.status).toBe("refused");
    expect(JSON.stringify(answer)).not.toContain("issued-token");
    expect(JSON.stringify(answer)).not.toContain("refresh-token");
    const stored = await t.run(async (ctx) => await ctx.db.query("connections").collect());
    expect(stored[0]!.refreshLockedUntil).toBe(0);
    expect(github.requests("GET")).toEqual([]);
  });

  test("isn't connected from a code GitHub refuses", async () => {
    const refused = await run("connection:connectShared", { owner: "another-owner", uses: [{ organization: "other", reach: ["acme"] }], blob: JSON.stringify({ code: "no", codeVerifier: VERIFIER, redirectUri: REDIRECT }) });
    expect(refused).toMatchObject({ status: "refused" });
  });
});
