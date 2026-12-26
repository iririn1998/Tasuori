import { createFileRoute, redirect } from "@tanstack/react-router";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { queryClient } from "@/queryClient.ts";
import { pickStartWorkspace } from "@/utils/lastWorkspace.ts";

// 画面は持たず、最後に開いたチームへ振り分ける。所属がなければチームを作る画面へ
export const Route = createFileRoute("/_authenticated/")({
  beforeLoad: async ({ context }) => {
    const workspaces = await queryClient.ensureQueryData(workspacesQuery);
    const workspace = pickStartWorkspace(context.userId, workspaces);
    if (!workspace) {
      throw redirect({ to: "/teams/new" });
    }
    throw redirect({ to: "/teams/$workspaceId/tasks", params: { workspaceId: workspace.id } });
  },
});
