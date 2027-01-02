import { isClerkAPIResponseError } from "@clerk/react/errors";

const commonMessages = [
  ["form_code_incorrect", "確認コードが正しくありません。"],
  ["verification_expired", "確認コードの有効期限が切れました。コードを再送してください。"],
  ["verification_failed", "確認コードの入力回数が上限に達しました。コードを再送してください。"],
  ["too_many_requests", "リクエストが多すぎます。しばらくしてから再度お試しください。"],
] as const;

// 新しいパスワードを決める画面で使う
export const newPasswordMessages = [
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
] as const;

// Clerk のエラーコードを文言に変える関数を作る。知らないエラーは既定の文言にする
export const createClerkErrorMessage = (
  pageMessages: (readonly [code: string, message: string])[],
  defaultMessage: string,
) => {
  const messages = new Map<string, string>([...commonMessages, ...pageMessages]);

  return (error: unknown, fallback: string = defaultMessage): string => {
    if (!error) {
      return fallback;
    }
    const code = isClerkAPIResponseError(error) ? error.errors[0]?.code : undefined;
    return (code && messages.get(code)) || fallback;
  };
};
