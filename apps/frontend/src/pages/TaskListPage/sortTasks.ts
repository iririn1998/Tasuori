import { sortBy } from "es-toolkit";
import { taskPrioritySchema, type Task } from "@/schema/taskSchema.ts";
import type { TaskSort } from "./schema/taskListQuerySchema.ts";

// 未設定のタスクは最後に並べる
const criteria: Record<TaskSort, ((task: Task) => unknown)[]> = {
  manual: [],
  dueDate: [(task) => task.dueDate === null, (task) => task.dueDate],
  priority: [(task) => taskPrioritySchema.options.indexOf(task.priority)],
  estimate: [(task) => task.estimate === null, (task) => task.estimate],
  updatedAt: [(task) => -Date.parse(task.updatedAt)],
};

export const sortTasks = (tasks: Task[], sort: TaskSort) =>
  sortBy(tasks, [...criteria[sort], (task) => task.sortKey, (task) => task.id]);
