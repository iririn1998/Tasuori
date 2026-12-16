import { type LocalTransactionOrigin, isTransactionOrigin } from "@hocuspocus/server";

/** サーバー自身が文書を変更するときのトランザクションの origin（保存の対象にする） */
export const SERVER_ORIGIN: LocalTransactionOrigin = { source: "local", context: { server: true } };

/** 端末（WebSocket の接続）から届いた変更か。端末の利用者 ID も返す。 */
export const getClientOrigin = (origin: unknown): { userId: string | null } | null => {
  if (!isTransactionOrigin(origin) || origin.source !== "connection") return null;
  const context: unknown = origin.connection.context;
  const userId =
    typeof context === "object" &&
    context !== null &&
    "userId" in context &&
    typeof context.userId === "string"
      ? context.userId
      : null;
  return { userId };
};
