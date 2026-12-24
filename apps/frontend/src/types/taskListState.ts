export type TaskListState = {
  to: "/tasks" | "/my-tasks";
  search: Record<string, unknown>;
  openedTaskId: string;
  collapsedIds: string[];
};
