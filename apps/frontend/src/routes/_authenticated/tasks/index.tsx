import { createFileRoute } from "@tanstack/react-router";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskListPage } from "@/pages/TaskListPage/index.tsx";

const TasksRoute = () => <TaskListPage scope="all" workspace={useWorkspace()} />;

export const Route = createFileRoute("/_authenticated/tasks/")({
  component: TasksRoute,
});
