import { partition, sortBy } from "es-toolkit";
import type { SortDescriptor } from "react-aria-components";
import { taskPrioritySchema, taskStatusSchema, type Task } from "@/schema/taskSchema.ts";
import type { Member } from "@/types/workspace.ts";
import type { TaskListQuery, TaskSort } from "./schema/taskListQuerySchema.ts";

type SortQuery = Pick<TaskListQuery, "sort" | "reverse">;

type SortValue = string | number | null;

const sortValues: Record<TaskSort, (task: Task, members: Member[]) => SortValue> = {
  manual: () => null,
  status: (task) => taskStatusSchema.options.indexOf(task.status),
  displayId: (task) => task.displayId,
  title: (task) => task.title,
  priority: (task) => taskPrioritySchema.options.indexOf(task.priority),
  assignee: (task, members) => members.find(({ id }) => id === task.assigneeId)?.name ?? null,
  dueDate: (task) => task.dueDate,
  estimate: (task) => task.estimate,
};

// TSK-2 を TSK-10 より前に並べる
const collator = new Intl.Collator("ja", { numeric: true });

const compareValues = (a: SortValue, b: SortValue) =>
  typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));

export const sortTasks = (tasks: Task[], { sort, reverse }: SortQuery, members: Member[]) => {
  const manualTasks = sortBy(tasks, [(task) => task.sortKey, (task) => task.id]);
  const items = manualTasks.map((task) => ({ task, value: sortValues[sort](task, members) }));
  // 未設定のタスクは、逆順でも最後に並べる
  const [setItems, unsetItems] = partition(items, ({ value }) => value !== null);
  const sortedItems = setItems.toSorted((a, b) =>
    reverse ? compareValues(b.value, a.value) : compareValues(a.value, b.value),
  );
  return [...sortedItems, ...unsetItems].map(({ task }) => task);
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
