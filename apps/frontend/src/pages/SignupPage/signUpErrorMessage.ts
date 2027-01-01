import { createClerkErrorMessage, newPasswordMessages } from "@/utils/createClerkErrorMessage.ts";

const captchaFailed =
  "ボットではないことを確認できませんでした。ページを再読み込みして再度お試しください。";

export const signUpErrorMessage = createClerkErrorMessage(
  [
    ...newPasswordMessages,
    ["form_identifier_exists", "このメールアドレスは既に登録されています。"],
    [
      "form_email_address_blocked",
      "このメールアドレスは使用できません。別のメールアドレスを入力してください。",
    ],
    ["captcha_invalid", captchaFailed],
    ["captcha_unavailable", captchaFailed],
  ],
  "アカウントを登録できませんでした。時間をおいて再度お試しください。",
);
