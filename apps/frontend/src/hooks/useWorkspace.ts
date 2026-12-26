import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import type { Workspace } from "@/types/workspace.ts";

// タスクの同期が未実装のため、チーム名と ID の接頭辞のほかは空にする
export const useWorkspace = (workspaceId: string): Workspace => {
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const workspace = workspaces.find(({ id }) => id === workspaceId);
  // 開いている間に一覧を取り直し、チームから外れていたと分かったとき
  if (!workspace) {
    throw notFound({ routeId: "/_authenticated/teams/$workspaceId" });
  }
  return { ...workspace, members: [], tags: [], tasks: [] };
};
