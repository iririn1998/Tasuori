import * as v from "valibot";

export const VERIFICATION_CODE_LENGTH = 6;

export const verificationCodeSchema = v.object({
  code: v.pipe(
    v.string(),
    v.nonEmpty("確認コードを入力してください。"),
    v.regex(
      new RegExp(`^\\d{${VERIFICATION_CODE_LENGTH}}$`),
      `確認コードは ${VERIFICATION_CODE_LENGTH} 桁の数字で入力してください。`,
    ),
  ),
});

export type VerificationCodeValues = v.InferOutput<typeof verificationCodeSchema>;
