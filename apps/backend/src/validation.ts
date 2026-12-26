import type { Context } from "hono";

// 検証に失敗した入力（メールアドレスなど）は、応答にもログにも出さない
export const rejectInvalidInput = (result: { success: boolean }, c: Context) =>
  result.success ? undefined : c.json({ error: "Bad Request" }, 400);
