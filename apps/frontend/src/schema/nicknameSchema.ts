import * as v from "valibot";

const NICKNAME_MAX_LENGTH = 50;

export const nicknameSchema = v.object({
  nickname: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("ユーザー名を入力してください。"),
    v.maxLength(
      NICKNAME_MAX_LENGTH,
      `ユーザー名は ${NICKNAME_MAX_LENGTH} 文字以内で入力してください。`,
    ),
  ),
});

export type NicknameValues = v.InferOutput<typeof nicknameSchema>;
