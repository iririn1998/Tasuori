import type { Context } from "hono";
import * as v from "valibot";

export const uuidSchema = v.pipe(v.string(), v.uuid());

// 検証に失敗した入力（メールアドレスなど）は、応答にもログにも出さない
export const rejectInvalidInput = (result: { success: boolean }, c: Context) =>
  result.success ? undefined : c.json({ error: "Bad Request" }, 400);
