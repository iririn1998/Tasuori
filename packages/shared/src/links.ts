// メールに載せる画面の URL（frontend のルーティングと合わせる）。トークンは base64url なのでそのまま URL に入れられる。

export const APP_LINKS = {
  /** メール確認（確認 URL は 24 時間・1 回限り） */
  verifyEmail: (token: string) => `/verify-email?token=${encodeURIComponent(token)}`,
  /** パスワード再設定（再設定 URL は 1 時間・1 回限り） */
  resetPassword: (token: string) => `/reset-password?token=${encodeURIComponent(token)}`,
  /** チームへの招待（招待 URL は 24 時間・1 回限り） */
  invitation: (token: string) => `/invitations/${encodeURIComponent(token)}`,
} as const;
