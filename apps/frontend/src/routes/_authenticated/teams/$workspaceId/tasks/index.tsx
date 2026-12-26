import { createFileRoute } from "@tanstack/react-router";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskListPage } from "@/pages/TaskListPage/index.tsx";

const TasksRoute = () => {
  const { workspaceId } = Route.useParams();

  return <TaskListPage scope="all" workspace={useWorkspace(workspaceId)} />;
};

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/tasks/")({
  component: TasksRoute,
});
