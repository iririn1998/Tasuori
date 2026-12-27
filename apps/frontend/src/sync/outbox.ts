const OUTBOX_PREFIX = "tasuori:outbox";

// 未送信の変更の保存先と、送信を担当するタブの選出は、利用者とチームの組ごとに分ける
export const outboxName = (userId: string, workspaceId: string) =>
  `${OUTBOX_PREFIX}:${userId}:${workspaceId}`;

// 未送信の変更を保存したことのあるチーム
export const findOutboxWorkspaceIds = async (userId: string) => {
  const prefix = outboxName(userId, "");
  const databases = await indexedDB.databases();
  return databases.flatMap(({ name }) =>
    name?.startsWith(prefix) ? [name.slice(prefix.length)] : [],
  );
};
