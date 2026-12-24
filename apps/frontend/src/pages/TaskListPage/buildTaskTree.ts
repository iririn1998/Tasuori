import { groupBy } from "es-toolkit";
import type { Task } from "@/schema/taskSchema.ts";

export type TaskNode = {
  task: Task;
  children: TaskNode[];
};

const ROOT = "";

export const buildTaskTree = (tasks: Task[]): TaskNode[] => {
  const ids = new Set(tasks.map((task) => task.id));
  // 親が一覧にないタスクも見落とさないよう、最上位に置く
  const tasksByParent = groupBy(tasks, ({ parentTaskId }) =>
    parentTaskId !== null && ids.has(parentTaskId) ? parentTaskId : ROOT,
  );
  const toNodes = (parentId: string): TaskNode[] =>
    (tasksByParent[parentId] ?? []).map((task) => ({ task, children: toNodes(task.id) }));

  return toNodes(ROOT);
};
