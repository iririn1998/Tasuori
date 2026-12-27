import { createFileRoute } from "@tanstack/react-router";
import { useTaskActions } from "@/hooks/useTaskActions.ts";
import { useTaskSyncStatus } from "@/hooks/useTaskSyncStatus.ts";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskListPage } from "@/pages/TaskListPage/index.tsx";

const TasksRoute = () => {
  const { workspaceId } = Route.useParams();

  return (
    <TaskListPage
      scope="all"
      workspace={useWorkspace(workspaceId)}
      actions={useTaskActions(workspaceId)}
      syncStatus={useTaskSyncStatus(workspaceId)}
    />
  );
};

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/tasks/")({
  component: TasksRoute,
});
