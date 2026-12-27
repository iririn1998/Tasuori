import {
  IndexedDBAdapter,
  startOfflineExecutor,
  type OnlineDetector,
} from "@tanstack/offline-transactions";
import type { QueryClient } from "@tanstack/react-query";
import { createTaskActions } from "./createTaskActions.ts";
import { createTaskCollection, type TaskApi } from "./createTaskCollection.ts";
import { createTaskMutationFns } from "./createTaskMutationFns.ts";
import { isRejected } from "./isRejected.ts";
import { OutboxLeaderElection } from "./OutboxLeaderElection.ts";
import { outboxName } from "./outbox.ts";

export type TaskSyncOptions = {
  userId: string;
  workspaceId: string;
  api: TaskApi;
  queryClient: QueryClient;
  onlineDetector?: OnlineDetector;
};

// 1 つのチームのタスクを端末に写し、変更を送る。未送信の変更は、担当のタブだけが保存して送る
export const createTaskSync = ({
  userId,
  workspaceId,
  api,
  queryClient,
  onlineDetector,
}: TaskSyncOptions) => {
  const { collection, applySavedTasks } = createTaskCollection({ workspaceId, api, queryClient });
  const executor = startOfflineExecutor({
    collections: { tasks: collection },
    mutationFns: createTaskMutationFns({ workspaceId, api, applySavedTasks }),
    storage: new IndexedDBAdapter(outboxName(userId, workspaceId)),
    leaderElection: new OutboxLeaderElection(outboxName(userId, workspaceId)),
    shouldRetry: (error) => !isRejected(error),
    onlineDetector,
  });
  let keepLoaded: { unsubscribe: () => void } | undefined;

  return {
    collection,
    executor,
    actions: createTaskActions({ userId, collection, executor }),
    // 一度開いたチームのタスクは、ログインしている間は手元に残し、取り直し続ける
    open: () => {
      keepLoaded ??= collection.subscribeChanges(() => {});
      return collection;
    },
    dispose: () => {
      keepLoaded?.unsubscribe();
      executor.dispose();
      void collection.cleanup();
    },
  };
};

export type TaskSync = ReturnType<typeof createTaskSync>;
