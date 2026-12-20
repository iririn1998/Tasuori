import { isClerkAPIResponseError } from "@clerk/react/errors";

const invalidCredentials = "メールアドレスまたはパスワードが正しくありません。";

const messages = new Map([
  ["form_identifier_not_found", invalidCredentials],
  ["form_password_incorrect", invalidCredentials],
  ["strategy_for_user_invalid", invalidCredentials],
  ["form_code_incorrect", "確認コードが正しくありません。"],
  ["verification_expired", "確認コードの有効期限が切れました。コードを再送してください。"],
  ["verification_failed", "確認コードの入力回数が上限に達しました。コードを再送してください。"],
  [
    "user_locked",
    "ログインの失敗が続いたため、アカウントが一時的にロックされています。しばらくしてから再度お試しください。",
  ],
  ["too_many_requests", "リクエストが多すぎます。しばらくしてから再度お試しください。"],
  [
    "form_password_pwned",
    "このパスワードは過去に漏洩したことが確認されています。パスワードを再設定してください。",
  ],
]);

export const defaultSignInErrorMessage =
  "ログインできませんでした。時間をおいて再度お試しください。";

export const signInErrorMessage = (
  error: unknown,
  fallback: string = defaultSignInErrorMessage,
): string => {
  if (!error) {
    return fallback;
  }
  const code = isClerkAPIResponseError(error) ? error.errors[0]?.code : undefined;
  return (code && messages.get(code)) || fallback;
};
