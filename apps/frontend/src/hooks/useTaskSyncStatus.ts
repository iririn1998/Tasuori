import { useSyncExternalStore } from "react";
import type { TaskSyncStatus } from "@/types/workspace.ts";
import { useIsOnline } from "./useIsOnline.ts";
import { useTaskSync } from "./useTaskSync.ts";

export const useTaskSyncStatus = (workspaceId: string): TaskSyncStatus => {
  const { tracker } = useTaskSync(workspaceId);
  const { unsent, failed, isLeader } = useSyncExternalStore(tracker.subscribe, tracker.getSnapshot);
  const isOnline = useIsOnline();

  return {
    unsentTaskIds: [...unsent.values()].map(({ taskId }) => taskId),
    failedTaskId: failed?.taskId ?? null,
    // 担当でないタブは変更を保存できないので、オフラインの間は編集させない
    isReadOnly: !isLeader && !isOnline,
  };
};
