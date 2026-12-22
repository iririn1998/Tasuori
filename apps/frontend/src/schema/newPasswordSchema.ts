import * as v from "valibot";

export const PASSWORD_MIN_LENGTH = 8;

export const newPasswordSchema = v.object({
  password: v.pipe(
    v.string(),
    v.nonEmpty("パスワードを入力してください。"),
    v.minLength(
      PASSWORD_MIN_LENGTH,
      `パスワードは ${PASSWORD_MIN_LENGTH} 文字以上で入力してください。`,
    ),
  ),
});

export type NewPasswordValues = v.InferOutput<typeof newPasswordSchema>;
