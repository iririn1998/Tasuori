import { createFileRoute } from "@tanstack/react-router";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskListPage } from "@/pages/TaskListPage/index.tsx";

const MyTasksRoute = () => {
  const { workspaceId } = Route.useParams();

  return <TaskListPage scope="mine" workspace={useWorkspace(workspaceId)} />;
};

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/my-tasks")({
  component: MyTasksRoute,
});
