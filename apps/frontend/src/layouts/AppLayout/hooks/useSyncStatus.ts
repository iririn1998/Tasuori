import { useSyncExternalStore } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { useIsOnline } from "@/hooks/useIsOnline.ts";
import { useTaskSync } from "@/hooks/useTaskSync.ts";
import { useTaskSyncStatus } from "@/hooks/useTaskSyncStatus.ts";
import { tasksQueryKey } from "@/sync/createTaskCollection.ts";
import { getSyncState } from "../getSyncState.ts";

export const useSyncStatus = (workspaceId: string) => {
  const sync = useTaskSync(workspaceId);
  const { unsent, failed } = useSyncExternalStore(sync.tracker.subscribe, sync.tracker.getSnapshot);
  const { isReadOnly } = useTaskSyncStatus(workspaceId);
  const isOnline = useIsOnline();
  // 一定の間隔での取り直しのたびには出さず、最初の取得だけを同期中とする
  const isLoading =
    useIsFetching({
      queryKey: tasksQueryKey(workspaceId),
      predicate: ({ state }) => state.status === "pending",
    }) > 0;

  return {
    state: getSyncState({ isOnline, isLoading, unsentCount: unsent.size, isFailed: !!failed }),
    unsentCount: unsent.size,
    failedTitle: failed?.title ?? null,
    isReadOnly,
    retry: sync.retry,
    discard: sync.discard,
  };
};
