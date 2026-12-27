import type { ChangedTask } from "@/sync/createSyncTracker.ts";

const messages = {
  insert: (title: string) => `「${title}」を作成できなかったため、取り消しました。`,
  update: (title: string) => `「${title}」への変更を保存できなかったため、元に戻しました。`,
  delete: (title: string) => `「${title}」を削除できなかったため、元に戻しました。`,
};

export const rejectionMessage = ({ type, title }: ChangedTask) => messages[type](title);
