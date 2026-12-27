import { intersection } from "es-toolkit";
import type { ChangedTask } from "./createSyncTracker.ts";
import { createTaskSync, type TaskSync, type TaskSyncOptions } from "./createTaskSync.ts";
import { findOutboxWorkspaceIds } from "./outbox.ts";

// ログイン中の利用者の、チームごとの同期をまとめて持つ。同じチームの同期は 1 つだけ作る
export const createTaskSyncRegistry = (
  options: Omit<TaskSyncOptions, "workspaceId" | "onRejected">,
) => {
  const syncs = new Map<string, TaskSync>();
  let resumed = false;
  let onRejected: ((change: ChangedTask) => void) | undefined;
  let disposed = false;

  const get = (workspaceId: string) => {
    const existing = syncs.get(workspaceId);
    if (existing) {
      return existing;
    }
    const sync = createTaskSync({
      ...options,
      workspaceId,
      onRejected: (change) => onRejected?.(change),
    });
    syncs.set(workspaceId, sync);
    return sync;
  };

  return {
    get,
    // 取り消した変更を知らせる先。画面ができてから決まる
    setRejectionListener: (listener: (change: ChangedTask) => void) => {
      onRejected = listener;
    },
    // 未送信の変更が残っているチームは、開いていなくても送り始める。
    // 次に開くまで待つと、別のチームを見ている間は送られず、送れたと思ってタブを閉じやすいため
    resume: (workspaceIds: string[]) => {
      if (resumed) {
        return;
      }
      resumed = true;
      void findOutboxWorkspaceIds(options.userId).then((outboxWorkspaceIds) => {
        if (disposed) {
          return;
        }
        for (const workspaceId of intersection(outboxWorkspaceIds, workspaceIds)) {
          get(workspaceId);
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
