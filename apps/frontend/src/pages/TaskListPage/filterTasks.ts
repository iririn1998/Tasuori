import type { Task } from "@/schema/taskSchema.ts";
import { UNSET, type TaskListQuery } from "./schema/taskListQuerySchema.ts";

const includesSome = (selected: string[], values: string[]) =>
  selected.length === 0 || values.some((value) => selected.includes(value));

const dueValues = (dueDate: string | null, today: string) => {
  if (dueDate === null) {
    return [UNSET];
  }
  if (dueDate === today) {
    return ["today"];
  }
  return dueDate < today ? ["overdue"] : [];
};

const matchesKeyword = ({ displayId, title, description }: Task, keyword: string) => {
  const normalizedKeyword = keyword.trim().toLowerCase();
  return [displayId ?? "", title, description].some((text) =>
    text.toLowerCase().includes(normalizedKeyword),
  );
};

export const filterTasks = (tasks: Task[], query: TaskListQuery, today: string) =>
  tasks.filter(
    (task) =>
      matchesKeyword(task, query.keyword) &&
      includesSome(query.assignee, [task.assigneeId ?? UNSET]) &&
      includesSome(query.status, [task.status]) &&
      includesSome(query.tag, task.tagIds) &&
      includesSome(query.due, dueValues(task.dueDate, today)) &&
      includesSome(query.priority, [task.priority]) &&
      includesSome(query.estimate, [String(task.estimate ?? UNSET)]),
  );
