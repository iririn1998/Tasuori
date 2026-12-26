import { sql } from "drizzle-orm";
import type { Transaction } from "./client.ts";

// 同じ人の操作をトランザクションの終わりまで順番にする。ロックは必ずユーザー → チームの行の順に取る
export const lockUser = async (tx: Transaction, userId: string) => {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
};
