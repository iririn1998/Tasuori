import { eq } from "drizzle-orm";
import type { Database, Transaction } from "../db/client.ts";
import { workspaceMembers } from "../db/schema.ts";

export const memberIdsOf = async (executor: Database | Transaction, workspaceId: string) =>
  (
    await executor
      .select({ userId: workspaceMembers.userId })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspaceId))
  ).map((member) => member.userId);
