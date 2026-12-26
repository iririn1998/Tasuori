import { useLocation } from "@tanstack/react-router";

export const useTaskListLink = (workspaceId: string) => {
  const taskList = useLocation({ select: (location) => location.state.taskList });

  return {
    to: taskList?.to ?? "/teams/$workspaceId/tasks",
    params: { workspaceId },
    search: taskList?.search ?? {},
    state: { taskList },
  };
};
