import * as v from "valibot";

export const emailSchema = v.object({
  email: v.pipe(
    v.string(),
    v.nonEmpty("メールアドレスを入力してください。"),
    v.email("メールアドレスの形式で入力してください。"),
  ),
});

export type EmailValues = v.InferOutput<typeof emailSchema>;
