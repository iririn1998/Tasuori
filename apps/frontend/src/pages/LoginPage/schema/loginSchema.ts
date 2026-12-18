import * as v from "valibot";

export const loginSchema = v.object({
  email: v.pipe(
    v.string(),
    v.nonEmpty("メールアドレスを入力してください。"),
    v.email("メールアドレスの形式で入力してください。"),
  ),
  password: v.pipe(v.string(), v.nonEmpty("パスワードを入力してください。")),
});

export type LoginValues = v.InferOutput<typeof loginSchema>;
