import * as v from "valibot";
import { emailSchema } from "@/schema/emailSchema.ts";
import { newPasswordSchema } from "@/schema/newPasswordSchema.ts";

export const signupSchema = v.object({
  ...emailSchema.entries,
  ...newPasswordSchema.entries,
});

export type SignupValues = v.InferOutput<typeof signupSchema>;
