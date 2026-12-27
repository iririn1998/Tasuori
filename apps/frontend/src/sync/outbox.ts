import { IndexedDBAdapter, OutboxManager } from "@tanstack/offline-transactions";
import { sum } from "es-toolkit";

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

const openOutbox = (userId: string, workspaceId: string) =>
  new OutboxManager(new IndexedDBAdapter(outboxName(userId, workspaceId)), {});

// チームの未送信の変更を消し、消した数を返す。
// 保存先ごと消すと、送信を止めても残る接続が閉じるまで終わらないため、中身を消す
export const clearOutbox = async (userId: string, workspaceId: string) => {
  const outbox = openOutbox(userId, workspaceId);
  const count = await outbox.count();
  await outbox.clear();
  return count;
};

// 開いていないチームの分も含めた、未送信の変更の数
export const countOutboxes = async (userId: string) => {
  const workspaceIds = await findOutboxWorkspaceIds(userId);
  const counts = await Promise.all(
    workspaceIds.map((workspaceId) => openOutbox(userId, workspaceId).count()),
  );
  return sum(counts);
};

export const clearOutboxes = async (userId: string) => {
  const workspaceIds = await findOutboxWorkspaceIds(userId);
  await Promise.all(workspaceIds.map((workspaceId) => clearOutbox(userId, workspaceId)));
};
