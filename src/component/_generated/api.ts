/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";
import type { GenericId as Id } from "convex/values";
import { anyApi, componentsGeneric } from "convex/server";

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export const api: {
  connection: {
    activateAdditionalAccounts: FunctionReference<
      "mutation",
      "public",
      { organization: string },
      null
    >;
    additionalAccountsActive: FunctionReference<
      "query",
      "public",
      { organization: string },
      boolean
    >;
    allow: FunctionReference<
      "mutation",
      "public",
      {
        connection: string;
        grants: Array<{
          immutableId?: string;
          instance: string;
          permission: string;
          resourceType: string;
        }>;
        holder: string;
        organization: string;
      },
      null
    >;
    connect: FunctionReference<
      "action",
      "public",
      { blob: string; organization: string; reach: Array<string> },
      | {
          account: { id: string; name: string };
          connection: string;
          previousNotEnded?: string;
          status: "connected";
        }
      | { reason: string; status: "refused" }
    >;
    connectShared: FunctionReference<
      "action",
      "public",
      {
        blob: string;
        owner: string;
        uses: Array<{ organization: string; reach: Array<string> }>;
      },
      | {
          account: { id: string; name: string };
          connection: string;
          previousNotEnded?: string;
          status: "connected";
        }
      | { reason: string; status: "refused" }
    >;
    disconnect: FunctionReference<
      "action",
      "public",
      { connection: string; forgetUnreadable?: boolean; organization: string },
      | { notEnded?: string; status: "disconnected" }
      | { status: "missing" }
      | { reason: string; status: "refused" }
    >;
    forOrganization: FunctionReference<
      "query",
      "public",
      { organization: string },
      Array<{
        account: { id: string; name: string };
        connection: string;
        expiresAt: number | null;
      }>
    >;
    issue: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        grant: {
          immutableId?: string;
          instance: string;
          permission: string;
          resourceType: string;
        };
        job: {
          environment: string | null;
          idToken: string | null;
          repository: { id: string; name: string; owner: string };
          step: "context" | "build" | "deploy";
        };
      },
      | {
          expiresAt: number | null;
          status: "issued";
          variables: Record<string, string>;
        }
      | { reason: string; status: "unavailable" }
      | { reason: string; status: "refused" }
    >;
    ofOrganization: FunctionReference<
      "query",
      "public",
      { organization: string },
      | { connection: string; status: "connected" }
      | { status: "missing" }
      | { reason: string; status: "refused" }
    >;
    status: FunctionReference<
      "query",
      "public",
      { connection: string; organization: string },
      | {
          account: { id: string; name: string };
          expiresAt: number | null;
          status: "connected";
        }
      | { status: "missing" }
    >;
    types: FunctionReference<
      "query",
      "public",
      {},
      Array<{ permissions: Array<string>; provider: string; type: string }>
    >;
  };
  deviceSignIn: {
    poll: FunctionReference<
      "action",
      "public",
      {
        organization?: string;
        owner: string;
        requestId: string;
        uses: Array<{ organization: string; reach: Array<string> }>;
      },
      | { pollAfterMs: number; status: "pending" }
      | {
          account: string;
          connectionId?: string;
          previousNotEnded?: string;
          status: "connected";
        }
      | { reason: string; status: "denied" }
      | { status: "expired" }
      | { reason: string; status: "refused" }
    >;
    present: FunctionReference<
      "query",
      "public",
      { organization: string; owner: string; requestId: string },
      {
        expiresAt: number;
        pollAfterMs: number;
        requestId: string;
        status: "started";
        userCode: string;
        verificationUrl: string;
        verificationUrlComplete?: string;
      } | null
    >;
    start: FunctionReference<
      "action",
      "public",
      { inputs?: Record<string, string>; organization: string; owner: string },
      | {
          expiresAt: number;
          pollAfterMs: number;
          requestId: string;
          status: "started";
          userCode: string;
          verificationUrl: string;
          verificationUrlComplete?: string;
        }
      | { reason: string; status: "refused" }
    >;
  };
  organizations: {
    create: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        spec: { name: string };
      },
      | { resource: { id: string; name: string; url: string }; status: "ready" }
      | { retryAfterSeconds: number; status: "inProgress" }
      | { reason: string; status: "personNeeded"; url: string }
      | { reason: string; status: "refused" }
    >;
    get: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        id: string;
      },
      | { resource: { id: string; name: string; url: string }; status: "found" }
      | { status: "missing" }
      | { reason: string; status: "refused" }
    >;
    list: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        parent: {};
      },
      | {
          resources: Array<{ id: string; name: string; url: string }>;
          status: "listed";
        }
      | { reason: string; status: "refused" }
    >;
    remove: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        id: string;
      },
      | { status: "removed" }
      | { status: "missing" }
      | { reason: string; status: "personNeeded"; url: string }
      | { reason: string; status: "refused" }
    >;
    update: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        changes: {};
        connection: string;
        id: string;
      },
      | { resource: { id: string; name: string; url: string }; status: "ready" }
      | { retryAfterSeconds: number; status: "inProgress" }
      | { reason: string; status: "personNeeded"; url: string }
      | { reason: string; status: "refused" }
      | { status: "missing" }
    >;
  };
  repositories: {
    archiveLink: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        id: string;
        ref: string;
      },
      | { expiresAt: number | null; status: "issued"; url: string }
      | { status: "missing" }
      | { reason: string; status: "refused" }
    >;
    create: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        spec: {
          defaultBranch: string;
          name: string;
          organization: string;
          visibility: "public" | "private";
        };
      },
      | {
          resource: {
            defaultBranch: string;
            id: string;
            immutableId: string;
            name: string;
            organization: string;
            protected: boolean;
            url: string;
            visibility: "public" | "private";
          };
          status: "ready";
        }
      | { retryAfterSeconds: number; status: "inProgress" }
      | { reason: string; status: "personNeeded"; url: string }
      | { reason: string; status: "refused" }
    >;
    get: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        id: string;
      },
      | {
          resource: {
            defaultBranch: string;
            id: string;
            immutableId: string;
            name: string;
            organization: string;
            protected: boolean;
            url: string;
            visibility: "public" | "private";
          };
          status: "found";
        }
      | { status: "missing" }
      | { reason: string; status: "refused" }
    >;
    list: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        parent: { organization: string };
      },
      | {
          resources: Array<{
            defaultBranch: string;
            id: string;
            immutableId: string;
            name: string;
            organization: string;
            protected: boolean;
            url: string;
            visibility: "public" | "private";
          }>;
          status: "listed";
        }
      | { reason: string; status: "refused" }
    >;
    remove: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        connection: string;
        id: string;
      },
      | { status: "removed" }
      | { status: "missing" }
      | { reason: string; status: "personNeeded"; url: string }
      | { reason: string; status: "refused" }
    >;
    update: FunctionReference<
      "action",
      "public",
      {
        caller: { holder: string; organization: string };
        changes: {
          name?: string;
          protected?: true;
          visibility?: "public" | "private";
        };
        connection: string;
        id: string;
      },
      | {
          resource: {
            defaultBranch: string;
            id: string;
            immutableId: string;
            name: string;
            organization: string;
            protected: boolean;
            url: string;
            visibility: "public" | "private";
          };
          status: "ready";
        }
      | { retryAfterSeconds: number; status: "inProgress" }
      | { reason: string; status: "personNeeded"; url: string }
      | { reason: string; status: "refused" }
      | { status: "missing" }
    >;
  };
} = anyApi as any;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export const internal: {
  connection: {
    authorized: FunctionReference<
      "query",
      "internal",
      {
        caller: { holder: string; organization: string };
        connection: string;
        grant: {
          immutableId?: string;
          instance: string;
          permission: string;
          resourceType: string;
        };
        names: "resource" | "createdIn" | "every";
        reach: string;
      },
      | {
          connection: {
            expiresAt: number | null;
            keyVersion: number;
            organization: string;
            refreshable: boolean;
            sealed: string;
            shared?: true;
          };
          immutableIds: Array<string> | null;
          reach: Array<string>;
          status: "allowed";
        }
      | { reason: string; status: "refused" }
    >;
    beginRefresh: FunctionReference<
      "mutation",
      "internal",
      { connection: string; now: number; sealed: string },
      "mine" | "waiting"
    >;
    forget: FunctionReference<
      "mutation",
      "internal",
      { connection: string; organization?: string; was: string },
      "forgotten" | "replaced"
    >;
    releaseRefresh: FunctionReference<
      "mutation",
      "internal",
      { connection: string; sealed: string },
      null
    >;
    reseal: FunctionReference<
      "mutation",
      "internal",
      {
        connection: string;
        expiresAt: number | null;
        keyVersion: number;
        refreshable: boolean;
        sealed: string;
        was: string;
      },
      "kept" | "gone"
    >;
    sealedOf: FunctionReference<
      "query",
      "internal",
      { connection: string; organization: string },
      {
        expiresAt: number | null;
        keyVersion: number;
        organization: string;
        refreshable: boolean;
        sealed: string;
        shared?: true;
      } | null
    >;
    store: FunctionReference<
      "mutation",
      "internal",
      {
        account: { id: string; name: string };
        expiresAt: number | null;
        keyVersion: number;
        organization: string;
        reach: Array<string>;
        refreshable: boolean;
        sealed: string;
        system: string;
        uses?: Array<{ organization: string; reach: Array<string> }>;
      },
      | {
          connection: string;
          replaced: {
            expiresAt: number | null;
            keyVersion: number;
            organization: string;
            refreshable: boolean;
            sealed: string;
            shared?: true;
          } | null;
        }
      | { reason: string; status: "refused" }
    >;
  };
  deviceSignIn: {
    activate: FunctionReference<
      "mutation",
      "internal",
      {
        expiresAt: number;
        intervalMs: number;
        keyVersion: number;
        owner: string;
        requestId: string;
        sealed: string;
        userCode: string;
        verificationUrl?: string;
        verificationUrlComplete?: string;
      },
      | {
          expiresAt: number;
          pollAfterMs: number;
          requestId: string;
          status: "started";
          userCode: string;
          verificationUrl: string;
          verificationUrlComplete?: string;
        }
      | { reason: string; status: "refused" }
    >;
    cancelStart: FunctionReference<
      "mutation",
      "internal",
      { owner: string; requestId: string },
      null
    >;
    claim: FunctionReference<
      "mutation",
      "internal",
      {
        claimId: string;
        organization?: string;
        organizations: Array<string>;
        owner: string;
        requestId: string;
      },
      | {
          keyVersion: number;
          organization: string;
          sealed: string;
          status: "claimed";
        }
      | { pollAfterMs: number; status: "pending" }
      | {
          account: string;
          connectionId?: string;
          previousNotEnded?: string;
          status: "connected";
        }
      | { reason: string; status: "denied" }
      | { status: "expired" }
      | { reason: string; status: "refused" }
    >;
    finishPoll: FunctionReference<
      "mutation",
      "internal",
      {
        claimId: string;
        owner: string;
        requestId: string;
        result:
          | {
              account: string;
              connectionId?: string;
              previousNotEnded?: string;
              status: "connected";
            }
          | { reason: string; status: "denied" }
          | { status: "expired" }
          | { reason: string; status: "refused" }
          | { extraMs: number; status: "retry" };
      },
      | { pollAfterMs: number; status: "pending" }
      | {
          account: string;
          connectionId?: string;
          previousNotEnded?: string;
          status: "connected";
        }
      | { reason: string; status: "denied" }
      | { status: "expired" }
      | { reason: string; status: "refused" }
    >;
    reserve: FunctionReference<
      "mutation",
      "internal",
      { organization: string; owner: string; requestId: string },
      | { status: "reserved" }
      | {
          expiresAt: number;
          pollAfterMs: number;
          requestId: string;
          status: "started";
          userCode: string;
          verificationUrl: string;
          verificationUrlComplete?: string;
        }
      | { reason: string; status: "refused" }
    >;
  };
} = anyApi as any;

export const components = componentsGeneric() as unknown as {};
