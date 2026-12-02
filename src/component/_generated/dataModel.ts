/* eslint-disable */
/**
 * Generated data model types.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  DocumentByName,
  TableNamesInDataModel,
  SystemTableNames,
  AnyDataModel,
} from "convex/server";
import type { GenericId } from "convex/values";

/**
 * A type describing your Convex data model.
 *
 * This type includes information about what tables you have, the type of
 * documents stored in those tables, and the indexes defined on them.
 *
 * This type is used to parameterize methods like `queryGeneric` and
 * `mutationGeneric` to make them type-safe.
 */

export type DataModel = {
  accountAdmission: {
    document: {
      active: boolean;
      incumbent?: Id<"connections">;
      organization: string;
      system: string;
      _id: Id<"accountAdmission">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "active"
      | "incumbent"
      | "organization"
      | "system";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_organization_and_system: ["organization", "system", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  connections: {
    document: {
      account: { id: string; name: string };
      connectedAt: number;
      expiresAt: number | null;
      keyVersion: number;
      organization: string;
      reach: Array<string>;
      refreshLockedUntil: number;
      refreshable: boolean;
      sealed: string;
      shared?: true;
      system: string;
      _id: Id<"connections">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "account"
      | "account.id"
      | "account.name"
      | "connectedAt"
      | "expiresAt"
      | "keyVersion"
      | "organization"
      | "reach"
      | "refreshable"
      | "refreshLockedUntil"
      | "sealed"
      | "shared"
      | "system";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_organization_and_system: ["organization", "system", "_creationTime"];
      by_owner_system_and_account: [
        "organization",
        "system",
        "account.id",
        "_creationTime",
      ];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  connectionUses: {
    document: {
      connection: Id<"connections">;
      organization: string;
      reach: Array<string>;
      system: string;
      _id: Id<"connectionUses">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "connection"
      | "organization"
      | "reach"
      | "system";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_connection: ["connection", "_creationTime"];
      by_organization_and_system: ["organization", "system", "_creationTime"];
      by_organization_system_and_connection: [
        "organization",
        "system",
        "connection",
        "_creationTime",
      ];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  deviceSignIns: {
    document: {
      expiresAt: number;
      organization: string;
      owner: string;
      requestId: string;
      state:
        | { status: "starting" }
        | {
            claim?: string;
            intervalMs: number;
            keyVersion: number;
            lockedUntil?: number;
            pollAt: number;
            sealed: string;
            status: "waiting";
            userCode: string;
            verificationUrl?: string;
            verificationUrlComplete?: string;
          }
        | {
            result:
              | {
                  account: string;
                  connectionId?: string;
                  previousNotEnded?: string;
                  status: "connected";
                }
              | { reason: string; status: "denied" }
              | { status: "expired" }
              | { reason: string; status: "refused" };
            status: "finished";
          };
      _id: Id<"deviceSignIns">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "expiresAt"
      | "organization"
      | "owner"
      | "requestId"
      | "state"
      | "state.claim"
      | "state.intervalMs"
      | "state.keyVersion"
      | "state.lockedUntil"
      | "state.pollAt"
      | "state.result"
      | "state.result.account"
      | "state.result.connectionId"
      | "state.result.previousNotEnded"
      | "state.result.reason"
      | "state.result.status"
      | "state.sealed"
      | "state.status"
      | "state.userCode"
      | "state.verificationUrl"
      | "state.verificationUrlComplete";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_owner: ["owner", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  grants: {
    document: {
      connection: Id<"connections">;
      holder: string;
      immutableId?: string;
      instance: string;
      names: "resource" | "createdIn" | "every";
      organization?: string;
      permission: string;
      resourceType: string;
      _id: Id<"grants">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "connection"
      | "holder"
      | "immutableId"
      | "instance"
      | "names"
      | "organization"
      | "permission"
      | "resourceType";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_connection_and_holder: ["connection", "holder", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
};

/**
 * The names of all of your Convex tables.
 */
export type TableNames = TableNamesInDataModel<DataModel>;

/**
 * The type of a document stored in Convex.
 *
 * @typeParam TableName - A string literal type of the table name (like "users").
 */
export type Doc<TableName extends TableNames> = DocumentByName<
  DataModel,
  TableName
>;

/**
 * An identifier for a document in Convex.
 *
 * Convex documents are uniquely identified by their `Id`, which is accessible
 * on the `_id` field. To learn more, see [Document IDs](https://docs.convex.dev/using/document-ids).
 *
 * Documents can be loaded using `db.get(tableName, id)` in query and mutation functions.
 *
 * IDs are just strings at runtime, but this type can be used to distinguish them from other
 * strings when type checking.
 *
 * @typeParam TableName - A string literal type of the table name (like "users").
 */
export type Id<TableName extends TableNames | SystemTableNames> =
  GenericId<TableName>;
