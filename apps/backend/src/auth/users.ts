import { and, eq, isNull } from "drizzle-orm";
import { users } from "../db/schema.ts";
import type { Db } from "../db/types.ts";

/** 未確認ならメール確認済みにする（確認済みの日時は変えない） */
export const markEmailVerified = async (db: Db, userId: string, now: Date): Promise<void> => {
  await db
    .update(users)
    .set({ emailVerifiedAt: now, updatedAt: now })
    .where(and(eq(users.id, userId), isNull(users.emailVerifiedAt)));
};
