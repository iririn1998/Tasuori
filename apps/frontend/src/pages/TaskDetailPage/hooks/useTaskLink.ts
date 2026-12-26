import { useLocation } from "@tanstack/react-router";

// 親子のタスクを行き来しても、開いたときの一覧へ戻れるように、一覧の状態を引き継ぐ
export const useTaskLink = (workspaceId: string) => {
  const taskList = useLocation({ select: (location) => location.state.taskList });

  return (taskId: string) => ({
    to: "/teams/$workspaceId/tasks/$taskId" as const,
    params: { workspaceId, taskId },
    state: { taskList },
  });
};
