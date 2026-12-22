import * as v from "valibot";

export const PASSWORD_MIN_LENGTH = 8;

export const signupSchema = v.object({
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
