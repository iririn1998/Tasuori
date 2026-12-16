import { APP_LINKS } from "@tasuori/shared";
import type { MailMessage } from "./mailer.ts";

// 送信するメールの文面

const footer = "\n\n心当たりがない場合は、このメールを破棄してください。\n\n— Tasuori";

export const verificationMail = (params: {
  appUrl: string;
  to: string;
  displayName: string;
  token: string;
}): MailMessage => ({
  to: params.to,
  subject: "【Tasuori】メールアドレスの確認",
  text:
    `${params.displayName} さん\n\nTasuori へのご登録ありがとうございます。\n` +
    `次の URL を開いて、メールアドレスの確認を完了してください（24 時間・1 回限り有効）。\n\n` +
    `${params.appUrl}${APP_LINKS.verifyEmail(params.token)}` +
    footer,
});

export const passwordResetMail = (params: {
  appUrl: string;
  to: string;
  displayName: string;
  token: string;
}): MailMessage => ({
  to: params.to,
  subject: "【Tasuori】パスワードの再設定",
  text:
    `${params.displayName} さん\n\nパスワード再設定の申請を受け付けました。\n` +
    `次の URL を開いて、新しいパスワードを設定してください（1 時間・1 回限り有効）。\n` +
    `再設定すると、ログイン中のすべての端末でログアウトします。\n\n` +
    `${params.appUrl}${APP_LINKS.resetPassword(params.token)}` +
    footer,
});

export const invitationMail = (params: {
  appUrl: string;
  to: string;
  workspaceName: string;
  inviterName: string;
  token: string;
}): MailMessage => ({
  to: params.to,
  subject: `【Tasuori】${params.inviterName} さんから「${params.workspaceName}」への招待`,
  text:
    `${params.inviterName} さんから、Tasuori のチーム「${params.workspaceName}」に招待されました。\n` +
    `次の URL を開いて参加してください（24 時間・1 回限り有効）。\n` +
    `このメールアドレス（${params.to}）でログインまたは登録すると参加できます。\n\n` +
    `${params.appUrl}${APP_LINKS.invitation(params.token)}` +
    footer,
});
