const formatter = new Intl.DateTimeFormat("ja-JP", {
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

// 期限は招待した時刻から数えるので、日付だけでなく時刻も出す
export const formatInvitationExpiry = (expiresAt: string) =>
  `${formatter.format(new Date(expiresAt))} まで`;
