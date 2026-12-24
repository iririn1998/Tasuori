import { useLocation } from "@tanstack/react-router";

export const useTaskListLink = () => {
  const taskList = useLocation({ select: (location) => location.state.taskList });

  return { to: taskList?.to ?? "/tasks", search: taskList?.search ?? {}, state: { taskList } };
};
