import * as v from "valibot";

export const verificationCodeSchema = v.object({
  code: v.pipe(
    v.string(),
    v.nonEmpty("確認コードを入力してください。"),
    v.transform((code) => code.normalize("NFKC").replace(/\D/g, "")),
    v.regex(/^\d{6}$/, "確認コードは 6 桁の数字で入力してください。"),
  ),
});

export type VerificationCodeValues = v.InferOutput<typeof verificationCodeSchema>;
