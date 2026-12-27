import type { Task, TaskChanges } from "@/schema/taskSchema.ts";
import { requestApi } from "./requestApi.ts";

// サーバーに保存されたタスク。削除したタスクには deletedAt が入る
export type SavedTask = Task & { displayId: string; deletedAt: string | null };

export type NewTask = Pick<Task, "id" | "title" | "parentTaskId" | "sortKey" | "createdAt">;

export type TaskUpdate = TaskChanges & Pick<Task, "updatedAt">;

type TaskList = { tasks: SavedTask[] };

const tasksPath = (workspaceId: string) => `/workspaces/${workspaceId}/tasks`;

// 削除していないタスクの全件
export const fetchTasks = async (workspaceId: string) =>
  (await requestApi<TaskList>(tasksPath(workspaceId))).tasks;

// 書き込みは、保存した後の行を返す（削除では、削除した行と最上位へ移した子）
export const createTask = async (workspaceId: string, task: NewTask) =>
  (await requestApi<TaskList>(tasksPath(workspaceId), { method: "POST", body: task })).tasks;

export const updateTask = async (workspaceId: string, taskId: string, update: TaskUpdate) =>
  (
    await requestApi<TaskList>(`${tasksPath(workspaceId)}/${taskId}`, {
      method: "PATCH",
      body: update,
    })
  ).tasks;

export const deleteTask = async (workspaceId: string, taskId: string) =>
  (await requestApi<TaskList>(`${tasksPath(workspaceId)}/${taskId}`, { method: "DELETE" })).tasks;
