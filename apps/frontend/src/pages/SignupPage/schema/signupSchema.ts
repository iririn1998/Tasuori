import * as v from "valibot";

const NICKNAME_MAX_LENGTH = 50;

export const PASSWORD_MIN_LENGTH = 8;

export const signupSchema = v.object({
  nickname: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("ユーザー名を入力してください。"),
    v.maxLength(
      NICKNAME_MAX_LENGTH,
      `ユーザー名は ${NICKNAME_MAX_LENGTH} 文字以内で入力してください。`,
    ),
  ),
  email: v.pipe(
    v.string(),
    v.nonEmpty("メールアドレスを入力してください。"),
    v.email("メールアドレスの形式で入力してください。"),
  ),
  password: v.pipe(
    v.string(),
    v.nonEmpty("パスワードを入力してください。"),
    v.minLength(
      PASSWORD_MIN_LENGTH,
      `パスワードは ${PASSWORD_MIN_LENGTH} 文字以上で入力してください。`,
    ),
  ),
});

export type SignupValues = v.InferOutput<typeof signupSchema>;
