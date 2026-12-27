import { ApiError } from "@/api/requestApi.ts";
import type { NewTask, SavedTask, TaskUpdate } from "@/api/tasks.ts";
import type { TaskApi } from "@/sync/createTaskCollection.ts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// 時間を置いて書き込みと読み取りを返し、読み取りは届いた時点の内容を返す
export const createFakeTaskServer = () => {
  const rows = new Map<string, SavedTask>();
  const requests: string[] = [];
  const state = { failure: null as Error | null, writeDelay: 0, listDelay: 0, number: 0 };

  const write = async (request: string, run: () => SavedTask[]) => {
    requests.push(request);
    await sleep(state.writeDelay);
    if (state.failure) {
      throw state.failure;
    }
    return run();
  };

  const createTask = (task: NewTask) => {
    const existing = rows.get(task.id);
    if (existing) {
      return [existing];
    }
    if (task.parentTaskId !== null && !rows.has(task.parentTaskId)) {
      throw new ApiError(400);
    }
    state.number += 1;
    const saved: SavedTask = {
      ...task,
      displayId: `TSK-${state.number}`,
      status: "todo",
      priority: "none",
      assigneeId: null,
      dueDate: null,
      estimate: null,
      updatedAt: task.createdAt,
      updatedBy: "user",
      deletedAt: null,
    };
    rows.set(task.id, saved);
    return [saved];
  };

  const updateTask = (taskId: string, update: TaskUpdate) => {
    const current = rows.get(taskId);
    if (!current) {
      throw new ApiError(404);
    }
    const saved = { ...current, ...update };
    rows.set(taskId, saved);
    return [saved];
  };

  const deleteTask = (taskId: string) => {
    const current = rows.get(taskId);
    if (!current) {
      throw new ApiError(404);
    }
    const deleted = { ...current, deletedAt: new Date().toISOString() };
    rows.set(taskId, deleted);
    const children = [...rows.values()]
      .filter(({ parentTaskId }) => parentTaskId === taskId)
      .map((child) => ({ ...child, parentTaskId: null }));
    for (const child of children) {
      rows.set(child.id, child);
    }
    return [deleted, ...children];
  };

  const api: TaskApi = {
    fetchTasks: async () => {
      const snapshot = [...rows.values()].filter(({ deletedAt }) => deletedAt === null);
      await sleep(state.listDelay);
      return snapshot;
    },
    createTask: (_, task) => write(`POST ${task.title}`, () => createTask(task)),
    updateTask: (_, taskId, update) =>
      write(`PATCH ${update.title ?? ""}`, () => updateTask(taskId, update)),
    deleteTask: (_, taskId) => write("DELETE", () => deleteTask(taskId)),
  };

  return { rows, requests, state, api, createTask };
};

export type FakeTaskServer = ReturnType<typeof createFakeTaskServer>;
