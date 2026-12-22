import * as v from "valibot";
import { emailSchema } from "@/schema/emailSchema.ts";

export const loginSchema = v.object({
  ...emailSchema.entries,
  password: v.pipe(v.string(), v.nonEmpty("パスワードを入力してください。")),
});

export type LoginValues = v.InferOutput<typeof loginSchema>;
