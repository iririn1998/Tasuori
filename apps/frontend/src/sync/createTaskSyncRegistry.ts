import { intersection } from "es-toolkit";
import { createTaskSync, type TaskSync, type TaskSyncOptions } from "./createTaskSync.ts";
import { findOutboxWorkspaceIds } from "./outbox.ts";

// ログイン中の利用者の、チームごとの同期をまとめて持つ。同じチームの同期は 1 つだけ作る
export const createTaskSyncRegistry = (options: Omit<TaskSyncOptions, "workspaceId">) => {
  const syncs = new Map<string, TaskSync>();
  let resumed = false;

  const get = (workspaceId: string) => {
    const existing = syncs.get(workspaceId);
    if (existing) {
      return existing;
    }
    const sync = createTaskSync({ ...options, workspaceId });
    syncs.set(workspaceId, sync);
    return sync;
  };

  return {
    get,
    // 未送信の変更が残っているチームは、開いていなくても送り始める。
    // 次に開くまで待つと、別のチームを見ている間は送られず、送れたと思ってタブを閉じやすいため
    resume: (workspaceIds: string[]) => {
      if (resumed) {
        return;
      }
      resumed = true;
      void findOutboxWorkspaceIds(options.userId).then((outboxWorkspaceIds) => {
        for (const workspaceId of intersection(outboxWorkspaceIds, workspaceIds)) {
          get(workspaceId);
        }
      });
    },
    dispose: () => {
      for (const sync of syncs.values()) {
        sync.dispose();
      }
      syncs.clear();
    },
  };
};

export type TaskSyncRegistry = ReturnType<typeof createTaskSyncRegistry>;
