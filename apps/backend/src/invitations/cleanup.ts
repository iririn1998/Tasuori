import type { Database } from "../db/client.ts";
import { workspaceInvitations } from "../db/schema.ts";
import { isExpired } from "./conditions.ts";

// 期限切れの招待は、メールアドレスのハッシュと伏せ字を早く手放すために行ごと消す
export const deleteExpiredInvitations = async (db: Database) => {
  await db.delete(workspaceInvitations).where(isExpired());
};
