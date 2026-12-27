import { createCollection } from "@tanstack/db";
import { queryCollectionOptions } from "@tanstack/query-db-collection";
import type { QueryClient } from "@tanstack/react-query";
import { omit } from "es-toolkit";
import type { NewTask, SavedTask, TaskUpdate } from "@/api/tasks.ts";
import type { Task } from "@/schema/taskSchema.ts";

export type TaskApi = {
  fetchTasks: (workspaceId: string) => Promise<SavedTask[]>;
  createTask: (workspaceId: string, task: NewTask) => Promise<SavedTask[]>;
  updateTask: (workspaceId: string, taskId: string, update: TaskUpdate) => Promise<SavedTask[]>;
  deleteTask: (workspaceId: string, taskId: string) => Promise<SavedTask[]>;
};

const REFETCH_INTERVAL_MS = 30_000;

const toTask = (savedTask: SavedTask): Task => omit(savedTask, ["deletedAt"]);

export const tasksQueryKey = (workspaceId: string) => ["workspaces", workspaceId, "tasks"];

// チームのタスクを、画面に戻ったとき・通信が戻ったとき・一定の間隔で全件取り直す
export const createTaskCollection = ({
  workspaceId,
  api,
  queryClient,
}: {
  workspaceId: string;
  api: TaskApi;
  queryClient: QueryClient;
}) => {
  const collection = createCollection(
    queryCollectionOptions({
      id: `tasks:${workspaceId}`,
      queryKey: tasksQueryKey(workspaceId),
      queryFn: async () => (await api.fetchTasks(workspaceId)).map(toTask),
      queryClient,
      getKey: (task: Task) => task.id,
      refetchInterval: REFETCH_INTERVAL_MS,
    }),
  );

  // 応答で受け取った行を取り込み、先に出していた値と入れ替える。
  // 画面で開いていないチームは、開いたときに全件を取るので取り込まない
  const applySavedTasks = async (savedTasks: SavedTask[]) => {
    if (collection.status === "loading") {
      // 最初の取得に失敗したときは画面がエラーになるので、取り込まずに終える
      await collection.preload().catch(() => {});
    }
    if (!collection.isReady()) {
      return;
    }
    await collection.utils.writeBatch(() => {
      for (const savedTask of savedTasks) {
        if (savedTask.deletedAt === null) {
          void collection.utils.writeUpsert(toTask(savedTask));
        } else if (collection.base.has(savedTask.id)) {
          void collection.utils.writeDelete(savedTask.id);
        }
      }
    });
  };

  return { collection, applySavedTasks };
};

export type TaskCollection = ReturnType<typeof createTaskCollection>["collection"];
