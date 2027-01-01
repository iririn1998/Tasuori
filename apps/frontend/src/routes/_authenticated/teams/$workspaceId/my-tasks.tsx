import { createFileRoute } from "@tanstack/react-router";
import { ActiveViewers } from "@/components/ActiveViewers/index.tsx";
import { useTaskActions } from "@/hooks/useTaskActions.ts";
import { useTaskSyncStatus } from "@/hooks/useTaskSyncStatus.ts";
import { useViewers } from "@/hooks/useViewers.ts";
import { useWorkspace } from "@/hooks/useWorkspace.ts";
import { TaskListPage } from "@/pages/TaskListPage/index.tsx";

const MyTasksRoute = () => {
  const { workspaceId } = Route.useParams();
  const workspace = useWorkspace(workspaceId);

  return (
    <>
      <TaskListPage
        scope="mine"
        workspace={workspace}
        actions={useTaskActions(workspaceId)}
        syncStatus={useTaskSyncStatus(workspaceId)}
      />
      <ActiveViewers viewers={useViewers(workspace)} />
    </>
  );
};

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/my-tasks")({
  component: MyTasksRoute,
});
