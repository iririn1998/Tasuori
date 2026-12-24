import { createFileRoute } from "@tanstack/react-router";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskListPage } from "@/pages/TaskListPage/index.tsx";

const MyTasksRoute = () => <TaskListPage scope="mine" workspace={useWorkspace()} />;

export const Route = createFileRoute("/_authenticated/my-tasks")({
  component: MyTasksRoute,
});
