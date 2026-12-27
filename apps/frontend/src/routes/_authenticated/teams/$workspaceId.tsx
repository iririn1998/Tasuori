import { createFileRoute, notFound } from "@tanstack/react-router";
import { confirmMembership } from "@/api/confirmMembership.ts";
import { membersQuery } from "@/api/membersQuery.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { TeamNotFoundPage } from "@/pages/TeamNotFoundPage/index.tsx";
import { queryClient } from "@/queryClient.ts";
import { getTaskSyncRegistry } from "@/sync/taskSyncRegistries.ts";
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
  // 初めて開くチームは、タスクとメンバーを取り終えてから表示する
  loader: async ({ context, params }) => {
    const taskSync = getTaskSyncRegistry(context.userId).get(params.workspaceId);
    await Promise.all([
      taskSync.open().preload(),
      queryClient.ensureQueryData(membersQuery(params.workspaceId)),
    ]).catch(async (error: unknown) => {
      // 前に取った一覧には残っていても、すでにチームから外れていたら、所属していないチームと同じ画面にする
      if (!(await confirmMembership(params.workspaceId))) {
        throw notFound();
      }
      throw error;
    });
  },
  notFoundComponent: TeamNotFoundPage,
});
