import { createFileRoute } from "@tanstack/react-router";
import { useTaskActions } from "@/hooks/useTaskActions.ts";
import { useTaskSyncStatus } from "@/hooks/useTaskSyncStatus.ts";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskDetailPage } from "@/pages/TaskDetailPage/index.tsx";

const TaskDetailRoute = () => {
  const { workspaceId, taskId } = Route.useParams();

  return (
    <TaskDetailPage
      key={taskId}
      taskId={taskId}
      workspace={useWorkspace(workspaceId)}
      actions={useTaskActions(workspaceId)}
      syncStatus={useTaskSyncStatus(workspaceId)}
    />
  );
};

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/tasks/$taskId")({
  component: TaskDetailRoute,
});
