import type { OfflineExecutor } from "@tanstack/offline-transactions";
import { isEqual, pick } from "es-toolkit";
import { generateKeyBetween } from "fractional-indexing";
import { v7 as uuidv7 } from "uuid";
import type { TaskChanges } from "@/schema/taskSchema.ts";
import type { TaskActions } from "@/types/workspace.ts";
import { toChangedTask, type SyncTracker } from "./createSyncTracker.ts";
import type { TaskCollection } from "./createTaskCollection.ts";
import type { TaskMutationFnName } from "./createTaskMutationFns.ts";

// 端末のデータを先に変えて画面に出し、送信は送信の仕組みに任せる
export const createTaskActions = ({
  userId,
  collection,
  executor,
  tracker,
}: {
  userId: string;
  collection: TaskCollection;
  executor: OfflineExecutor;
  tracker: SyncTracker;
}): TaskActions => {
  const mutate = (mutationFnName: TaskMutationFnName, run: () => void) => {
    const transaction = executor.createOfflineTransaction({ mutationFnName }).mutate(run);
    tracker.add(transaction.id, toChangedTask(transaction.mutations));
    // 送れなかった変更は、ライブラリが画面から取り消す
    void transaction.when("settled").catch(() => {
      tracker.finish(transaction.id);
    });
  };

  return {
    // 手動順では作った順に並べるため、チーム全体で最後の値の次にする
    addTask: ({ title, parentTaskId }) => {
      const lastSortKey = collection.toArray
        .map(({ sortKey }) => sortKey)
        .toSorted()
        .at(-1);
      const now = new Date().toISOString();
      mutate("createTask", () =>
        collection.insert({
          id: uuidv7(),
          displayId: null,
          title,
          status: "todo",
          priority: "none",
          assigneeId: null,
          dueDate: null,
          estimate: null,
          parentTaskId,
          sortKey: generateKeyBetween(lastSortKey ?? null, null),
          createdAt: now,
          updatedAt: now,
          updatedBy: userId,
        }),
      );
    },
    updateTask: (id: string, changes: TaskChanges) => {
      // 前後の空白だけを変えたタスク名など、値が変わらない保存は送らない
      const current = collection.get(id);
      const keys = Object.keys(changes) as (keyof TaskChanges)[];
      if (current && isEqual(pick(current, keys), changes)) {
        return;
      }
      mutate("updateTask", () =>
        collection.update(id, (draft) => {
          Object.assign(draft, changes, { updatedAt: new Date().toISOString(), updatedBy: userId });
        }),
      );
    },
    deleteTask: (id: string) => {
      mutate("deleteTask", () => collection.delete(id));
    },
  };
};
