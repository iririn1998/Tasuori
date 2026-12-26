export type TaskListState = {
  to: "/teams/$workspaceId/tasks" | "/teams/$workspaceId/my-tasks";
  search: Record<string, unknown>;
  openedTaskId: string;
  collapsedIds: string[];
};
