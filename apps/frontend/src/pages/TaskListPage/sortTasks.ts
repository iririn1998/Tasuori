import { orderBy } from "es-toolkit";
import type { SortDescriptor } from "react-aria-components";
import { taskPrioritySchema, type Task } from "@/schema/taskSchema.ts";
import type { TaskListQuery, TaskSort } from "./schema/taskListQuerySchema.ts";

type SortQuery = Pick<TaskListQuery, "sort" | "reverse">;

const sortValues: Record<TaskSort, (task: Task) => string | number | null> = {
  manual: () => null,
  dueDate: (task) => task.dueDate,
  priority: (task) => taskPrioritySchema.options.indexOf(task.priority),
  estimate: (task) => task.estimate,
  updatedAt: (task) => -Date.parse(task.updatedAt),
};

export const sortTasks = (tasks: Task[], { sort, reverse }: SortQuery) => {
  const getValue = sortValues[sort];
  // 未設定のタスクは、逆順でも最後に並べる
  return orderBy(
    tasks,
    [(task) => getValue(task) === null, getValue, (task) => task.sortKey, (task) => task.id],
    ["asc", reverse ? "desc" : "asc", "asc", "asc"],
  );
};

export const getNextSort = ({ sort, reverse }: SortQuery, selected: TaskSort): SortQuery => {
  if (sort !== selected) {
    return { sort: selected, reverse: false };
  }
  return reverse ? { sort: "manual", reverse: false } : { sort, reverse: true };
};

export const createSortDescriptor = ({ sort, reverse }: SortQuery): SortDescriptor | undefined => {
  if (sort === "manual") {
    return undefined;
  }
  // 優先度は高い順から始まる
  const isDescending = (sort === "priority") !== reverse;
  return { column: sort, direction: isDescending ? "descending" : "ascending" };
};
