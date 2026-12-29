import { createFileRoute } from "@tanstack/react-router";
import { ActiveViewers } from "@/components/ActiveViewers/index.tsx";
import { useTaskActions } from "@/hooks/useTaskActions.ts";
import { useTaskSyncStatus } from "@/hooks/useTaskSyncStatus.ts";
import { useViewers } from "@/hooks/useViewers.ts";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskDetailPage } from "@/pages/TaskDetailPage/index.tsx";

const TaskDetailRoute = () => {
  const { workspaceId, taskId } = Route.useParams();
  const workspace = useWorkspace(workspaceId);

  return (
    <>
      <TaskDetailPage
        key={taskId}
        taskId={taskId}
        workspace={workspace}
        actions={useTaskActions(workspaceId)}
        syncStatus={useTaskSyncStatus(workspaceId)}
      />
      <ActiveViewers viewers={useViewers(workspace, taskId)} />
    </>
  );
};

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/tasks/$taskId")({
  component: TaskDetailRoute,
});
