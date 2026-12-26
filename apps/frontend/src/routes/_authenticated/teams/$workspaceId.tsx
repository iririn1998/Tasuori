import { createFileRoute, notFound } from "@tanstack/react-router";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { TeamNotFoundPage } from "@/pages/TeamNotFoundPage/index.tsx";
import { queryClient } from "@/queryClient.ts";
import { rememberLastWorkspace } from "@/utils/lastWorkspace.ts";

export const Route = createFileRoute("/_authenticated/teams/$workspaceId")({
  // 存在しないチームも所属していないチームも同じ画面にし、チームがあるかどうかを明かさない
  beforeLoad: async ({ context, params }) => {
    const workspaces = await queryClient.ensureQueryData(workspacesQuery);
    if (!workspaces.some(({ id }) => id === params.workspaceId)) {
      throw notFound();
    }
    rememberLastWorkspace(context.userId, params.workspaceId);
  },
  notFoundComponent: TeamNotFoundPage,
});
