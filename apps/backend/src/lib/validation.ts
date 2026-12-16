import { tokenSchema, uuidSchema } from "@tasuori/shared";
import { validator } from "hono/validator";
import type { z } from "zod";
import { ApiError, notFound } from "./errors.ts";

const JSON_CONTENT_TYPE = /^application\/json\s*(;|$)/i;

/**
 * JSON の本文を Zod で検証する。Content-Type が application/json でない要求は受け付けない
 * （フォーム送信など、ブラウザーが別オリジンから送れる形式を拒否して CSRF 対策を補う）。
 */
export const jsonBody = <T extends z.ZodType>(schema: T) =>
  validator("json", async (value, c): Promise<z.output<T>> => {
    if (!JSON_CONTENT_TYPE.test(c.req.header("content-type") ?? "")) {
      throw new ApiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Content-Type は application/json にしてください",
      );
    }
    const result = await schema.safeParseAsync(value);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }));
      throw new ApiError(400, "VALIDATION_FAILED", "入力内容を確認してください", { issues });
    }
    return result.data;
  });

/** パスの ID。形式が違うものは存在しないものとして 404 にする。 */
export const parseUuidParam = (value: string | undefined): string => {
  const result = uuidSchema.safeParse(value);
  if (!result.success) throw notFound();
  return result.data;
};

/** パスのトークン。形式が違うものは無効な招待として扱う。 */
export const parseTokenParam = (value: string | undefined): string | null => {
  const result = tokenSchema.safeParse(value);
  return result.success ? result.data : null;
};
