import { createClerkErrorMessage } from "@/utils/createClerkErrorMessage.ts";

const invalidCredentials = "メールアドレスまたはパスワードが正しくありません。";

export const signInErrorMessage = createClerkErrorMessage(
  [
    ["form_identifier_not_found", invalidCredentials],
    ["form_password_incorrect", invalidCredentials],
    ["strategy_for_user_invalid", invalidCredentials],
    [
      "user_locked",
      "ログインの失敗が続いたため、アカウントが一時的にロックされています。しばらくしてから再度お試しください。",
    ],
    [
      "form_password_pwned",
      "このパスワードは過去に漏洩したことが確認されています。パスワードを再設定してください。",
    ],
  ],
  "ログインできませんでした。時間をおいて再度お試しください。",
);
