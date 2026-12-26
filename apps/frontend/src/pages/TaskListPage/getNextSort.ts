import type { TaskListQuery, TaskSort } from "./schema/taskListQuerySchema.ts";

type SortQuery = Pick<TaskListQuery, "sort" | "reverse">;

export const getNextSort = ({ sort, reverse }: SortQuery, selected: TaskSort): SortQuery => {
  if (sort !== selected) {
    return { sort: selected, reverse: false };
  }
  return reverse ? { sort: "manual", reverse: false } : { sort, reverse: true };
};
