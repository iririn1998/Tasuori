import { gt, lte, sql } from "drizzle-orm";
import { workspaceInvitations } from "../db/schema.ts";

// 期限内の招待だけを有効として扱う。期限切れの行は、消す前でも数えない
export const isUnexpired = () => gt(workspaceInvitations.expiresAt, sql`now()`);

export const isExpired = () => lte(workspaceInvitations.expiresAt, sql`now()`);
