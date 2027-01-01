import type { Database } from "../db/client.ts";
import { memberIdsOf } from "../workspaces/memberIds.ts";
import type { Hub } from "./hub.ts";
import type { ChangeTarget } from "./messages.ts";

// 変わったことだけを知らせ、中身は画面が API で取り直す。必ず、DB への保存が確定した後に呼ぶ。
// 知らせるのに失敗しても、保存の応答は失敗にしない
export const createNotifier = ({ db, hub }: { db: Database; hub: Hub }) => {
  const notify = async (
    userIds: string[] | Promise<string[]>,
    workspaceId: string,
    targets: ChangeTarget[],
  ) => {
    try {
      const recipients = await userIds;
      for (const target of targets) {
        hub.send(recipients, { type: "changed", workspaceId, target });
      }
    } catch (error) {
      console.error("変更を知らせられませんでした", error);
    }
  };

  return {
    // 相手は、知らせるたびに DB の所属から決める。外れた人には届かない
    notifyMembers: (workspaceId: string, ...targets: ChangeTarget[]) =>
      notify(memberIdsOf(db, workspaceId), workspaceId, targets),
    // チームの所属からは調べられない人に知らせる
    notifyUsers: (userIds: string[], workspaceId: string, ...targets: ChangeTarget[]) =>
      notify(userIds, workspaceId, targets),
  };
};

export type Notifier = ReturnType<typeof createNotifier>;
