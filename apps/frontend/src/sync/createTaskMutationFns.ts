import type { OfflineConfig } from "@tanstack/offline-transactions";
import { pick } from "es-toolkit";
import type { SavedTask, TaskUpdate } from "@/api/tasks.ts";
import type { Task } from "@/schema/taskSchema.ts";
import type { TaskApi } from "./createTaskCollection.ts";

type MutationFn = OfflineConfig["mutationFns"][string];

const NEW_TASK_KEYS = ["id", "title", "parentTaskId", "sortKey", "createdAt"] as const;

const UPDATE_KEYS = [
  "title",
  "status",
  "priority",
  "assigneeId",
  "dueDate",
  "estimate",
  "updatedAt",
] as const satisfies (keyof TaskUpdate)[];

// 1 つの操作を 1 回のリクエストで送り、応答の行を取り込む
export const createTaskMutationFns = ({
  workspaceId,
  api,
  applySavedTasks,
}: {
  workspaceId: string;
  api: TaskApi;
  applySavedTasks: (savedTasks: SavedTask[]) => Promise<void>;
}) => {
  const createTask: MutationFn = async ({ transaction }) => {
    for (const { modified } of transaction.mutations) {
      const task = modified as Task;
      await applySavedTasks(await api.createTask(workspaceId, pick(task, NEW_TASK_KEYS)));
    }
  };

  const updateTask: MutationFn = async ({ transaction }) => {
    for (const { key, changes } of transaction.mutations) {
      const update = pick(changes as TaskUpdate, UPDATE_KEYS);
      await applySavedTasks(await api.updateTask(workspaceId, String(key), update));
    }
  };

  const deleteTask: MutationFn = async ({ transaction }) => {
    for (const { key } of transaction.mutations) {
      await applySavedTasks(await api.deleteTask(workspaceId, String(key)));
    }
  };

  return { createTask, updateTask, deleteTask };
};

export type TaskMutationFnName = keyof ReturnType<typeof createTaskMutationFns>;
