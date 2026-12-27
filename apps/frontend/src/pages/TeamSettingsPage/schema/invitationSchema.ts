import * as v from "valibot";
import { emailSchema } from "@/schema/emailSchema.ts";

const EMAIL_MAX_LENGTH = 254;

export const invitationSchema = v.object({
  email: v.pipe(
    v.string(),
    v.trim(),
    emailSchema.entries.email,
    v.maxLength(
      EMAIL_MAX_LENGTH,
      `メールアドレスは ${EMAIL_MAX_LENGTH} 文字以内で入力してください。`,
    ),
  ),
});

export type InvitationValues = v.InferOutput<typeof invitationSchema>;
