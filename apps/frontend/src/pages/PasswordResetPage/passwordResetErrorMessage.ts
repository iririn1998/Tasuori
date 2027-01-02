import { createClerkErrorMessage, newPasswordMessages } from "@/utils/createClerkErrorMessage.ts";

export const passwordResetErrorMessage = createClerkErrorMessage(
  [
    ...newPasswordMessages,
    [
      "form_identifier_not_found",
      "確認コードを送信できませんでした。メールアドレスを確認してください。",
    ],
    ["user_locked", "アカウントが一時的にロックされています。しばらくしてから再度お試しください。"],
  ],
  "パスワードを再設定できませんでした。時間をおいて再度お試しください。",
);
