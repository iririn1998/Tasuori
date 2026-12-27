import {
  IndexedDBAdapter,
  startOfflineExecutor,
  type OnlineDetector,
} from "@tanstack/offline-transactions";
import type { QueryClient } from "@tanstack/react-query";
import { createSyncTracker, type ChangedTask } from "./createSyncTracker.ts";
import { createTaskActions } from "./createTaskActions.ts";
import { createTaskCollection, type TaskApi } from "./createTaskCollection.ts";
import { createTaskMutationFns } from "./createTaskMutationFns.ts";
import { isRejected } from "./isRejected.ts";
import { OutboxLeaderElection } from "./OutboxLeaderElection.ts";
import { outboxName } from "./outbox.ts";
import { trackMutationFns } from "./trackMutationFns.ts";

export type TaskSyncOptions = {
  userId: string;
  workspaceId: string;
  api: TaskApi;
  queryClient: QueryClient;
  onlineDetector?: OnlineDetector;
  onRejected?: (change: ChangedTask) => void;
};

// 1 つのチームのタスクを端末に写し、変更を送る。未送信の変更は、担当のタブだけが保存して送る
export const createTaskSync = ({
  userId,
  workspaceId,
  api,
  queryClient,
  onlineDetector,
  onRejected,
}: TaskSyncOptions) => {
  const { collection, applySavedTasks } = createTaskCollection({ workspaceId, api, queryClient });
  const tracker = createSyncTracker();
  const discardedIds = new Set<string>();
  let disposed = false;
  const notifyRejected = (change: ChangedTask) => {
    if (!disposed) {
      onRejected?.(change);
    }
  };
  const executor = startOfflineExecutor({
    collections: { tasks: collection },
    mutationFns: trackMutationFns(createTaskMutationFns({ workspaceId, api, applySavedTasks }), {
      tracker,
      discardedIds,
      onRejected: notifyRejected,
    }),
    storage: new IndexedDBAdapter(outboxName(userId, workspaceId)),
    leaderElection: new OutboxLeaderElection(outboxName(userId, workspaceId)),
    shouldRetry: (error) => !isRejected(error),
    onlineDetector,
    // 担当になったら、前のタブや前回から残っている変更も数える
    onLeadershipChange: (isLeader) => {
      tracker.setLeader(isLeader);
      if (isLeader) {
        void executor.peekOutbox().then(tracker.addOutbox);
      }
    },
  });
  let keepLoaded: { unsubscribe: () => void } | undefined;
  const retry = () => executor.getOnlineDetector().notifyOnline();

  return {
    collection,
    executor,
    tracker,
    actions: createTaskActions({
      userId,
      collection,
      executor,
      tracker,
      onRejected: notifyRejected,
    }),
    // 一度開いたチームのタスクは、ログインしている間は手元に残し、取り直し続ける
    open: () => {
      keepLoaded ??= collection.subscribeChanges(() => {});
      return collection;
    },
    retry,
    // 送れずにいる変更を、送らずに取り消す
    discard: () => {
      const { failed } = tracker.getSnapshot();
      if (failed) {
        discardedIds.add(failed.transactionId);
        retry();
      }
    },
    dispose: () => {
      disposed = true;
      keepLoaded?.unsubscribe();
      executor.dispose();
      void collection.cleanup();
    },
  };
};

export type TaskSync = ReturnType<typeof createTaskSync>;
