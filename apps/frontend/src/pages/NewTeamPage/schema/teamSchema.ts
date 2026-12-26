import * as v from "valibot";

const TEAM_NAME_MAX_LENGTH = 50;

export const teamSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("チーム名を入力してください。"),
    v.maxLength(
      TEAM_NAME_MAX_LENGTH,
      `チーム名は ${TEAM_NAME_MAX_LENGTH} 文字以内で入力してください。`,
    ),
  ),
  // 小文字で入力されても、大文字にして保存する
  idPrefix: v.pipe(
    v.string(),
    v.trim(),
    v.toUpperCase(),
    v.nonEmpty("ID の接頭辞を入力してください。"),
    v.regex(/^[A-Z]{2,5}$/, "ID の接頭辞は英字 2〜5 文字で入力してください。"),
  ),
});

export type TeamValues = v.InferOutput<typeof teamSchema>;
