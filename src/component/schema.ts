import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { connectionTables } from "jive-abstract-connector";
import { terminal, waiting } from "./github/deviceState";

// The component's own tables; an installing app cannot read them except through the component's functions.
export default defineSchema({
  ...connectionTables,
  deviceSignIns: defineTable({
    owner: v.string(), organization: v.string(), requestId: v.string(), expiresAt: v.number(),
    state: v.union(
      v.object({ status: v.literal("starting") }),
      waiting,
      v.object({ status: v.literal("finished"), result: terminal }),
    ),
  }).index("by_owner", ["owner"]),
});
