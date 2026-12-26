import { eq, sql } from "drizzle-orm";
import type { Transaction } from "./client.ts";
import { workspaces } from "./schema.ts";

// 同じ人の操作をトランザクションの終わりまで順番にする。ロックは必ずユーザー → チームの行の順に取る
export const lockUser = async (tx: Transaction, userId: string) => {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
};

// 同じチームへの操作をトランザクションの終わりまで順番にする
export const lockWorkspace = async (tx: Transaction, workspaceId: string) => {
  await tx
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for("update");
};
