import { isClerkAPIResponseError } from "@clerk/react/errors";

const messages = new Map([
  [
    "form_identifier_not_found",
    "確認コードを送信できませんでした。メールアドレスを確認してください。",
  ],
  ["form_password_length_too_short", "パスワードが短すぎます。より長いパスワードにしてください。"],
  [
    "form_password_size_in_bytes_exceeded",
    "パスワードが長すぎます。より短いパスワードにしてください。",
  ],
  [
    "form_password_not_strong_enough",
    "パスワードの強度が不十分です。より推測されにくいパスワードにしてください。",
  ],
  [
    "form_password_pwned",
    "このパスワードは過去に漏洩したことが確認されています。別のパスワードにしてください。",
  ],
  ["form_code_incorrect", "確認コードが正しくありません。"],
  ["verification_expired", "確認コードの有効期限が切れました。コードを再送してください。"],
  ["verification_failed", "確認コードの入力回数が上限に達しました。コードを再送してください。"],
  ["user_locked", "アカウントが一時的にロックされています。しばらくしてから再度お試しください。"],
  ["too_many_requests", "リクエストが多すぎます。しばらくしてから再度お試しください。"],
]);

export const defaultPasswordResetErrorMessage =
  "パスワードを再設定できませんでした。時間をおいて再度お試しください。";

export const passwordResetErrorMessage = (
  error: unknown,
  fallback: string = defaultPasswordResetErrorMessage,
): string => {
  if (!error) {
    return fallback;
  }
  const code = isClerkAPIResponseError(error) ? error.errors[0]?.code : undefined;
  return (code && messages.get(code)) || fallback;
};
