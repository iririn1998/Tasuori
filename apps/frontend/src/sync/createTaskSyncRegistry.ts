import { difference, intersection, isEqual } from "es-toolkit";
import type { ChangedTask } from "./createSyncTracker.ts";
import { createTaskSync, type TaskSync, type TaskSyncOptions } from "./createTaskSync.ts";
import { clearOutbox, findOutboxWorkspaceIds } from "./outbox.ts";
import { withMembershipCheck } from "./withMembershipCheck.ts";

type TaskSyncListeners = {
  onRejected: (change: ChangedTask) => void;
  onTeamLeft: () => void;
};

// ログイン中の利用者の、チームごとの同期をまとめて持つ。同じチームの同期は 1 つだけ作る
export const createTaskSyncRegistry = ({
  isMember,
  ...options
}: Omit<TaskSyncOptions, "workspaceId" | "onRejected"> & {
  isMember: (workspaceId: string) => Promise<boolean>;
}) => {
  const syncs = new Map<string, TaskSync>();
  let workspaceIds: string[] | null = null;
  let listeners: TaskSyncListeners | undefined;
  // チームから外れたため、送らずに取り消した変更があるチーム
  const droppedIds = new Set<string>();
  let disposed = false;

  const get = (workspaceId: string) => {
    const existing = syncs.get(workspaceId);
    if (existing) {
      return existing;
    }
    const sync = createTaskSync({
      ...options,
      workspaceId,
      api: withMembershipCheck(options.api, {
        isMember: () => isMember(workspaceId),
        onDropped: () => droppedIds.add(workspaceId),
      }),
      onRejected: (change) => listeners?.onRejected(change),
    });
    syncs.set(workspaceId, sync);
    return sync;
  };

  // チームの同期を止めて未送信の変更を消し、送れなかった変更があれば知らせる
  const leave = async (workspaceId: string, outboxWorkspaceIds: string[]) => {
    syncs.get(workspaceId)?.dispose();
    syncs.delete(workspaceId);
    const isDropped = droppedIds.delete(workspaceId);
    const clearedCount = outboxWorkspaceIds.includes(workspaceId)
      ? await clearOutbox(options.userId, workspaceId)
      : 0;
    if (isDropped || clearedCount > 0) {
      listeners?.onTeamLeft();
    }
  };

  return {
    get,
    // 知らせる先。画面ができてから決まる
    setListeners: (next: TaskSyncListeners) => {
      listeners = next;
    },
    // 所属チームの一覧を取るたびに呼ぶ。未送信の変更が残っているチームは、開いていなくても送り始める。
    // 次に開くまで待つと、別のチームを見ている間は送られず、送れたと思ってタブを閉じやすいため。
    // 一覧から消えたチームの変更は消す。最初は、前回から残っている変更があるチームを確かめる
    applyWorkspaceIds: (nextIds: string[]) => {
      if (isEqual(nextIds, workspaceIds)) {
        return;
      }
      const previousIds = workspaceIds;
      workspaceIds = nextIds;
      void findOutboxWorkspaceIds(options.userId).then(async (outboxWorkspaceIds) => {
        if (disposed) {
          return;
        }
        for (const workspaceId of intersection(outboxWorkspaceIds, nextIds)) {
          get(workspaceId);
        }
        for (const workspaceId of difference(previousIds ?? outboxWorkspaceIds, nextIds)) {
          await leave(workspaceId, outboxWorkspaceIds);
        }
      });
    },
    dispose: () => {
      disposed = true;
      for (const sync of syncs.values()) {
        sync.dispose();
      }
      syncs.clear();
    },
  };
};

export type TaskSyncRegistry = ReturnType<typeof createTaskSyncRegistry>;
