import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { WorkspaceSummary } from "@/api/workspaces.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";

export const useWorkspaceSummary = (workspaceId: string): WorkspaceSummary => {
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const workspace = workspaces.find(({ id }) => id === workspaceId);
  // 開いている間に一覧を取り直し、チームから外れていたと分かったとき
  if (!workspace) {
    throw notFound({ routeId: "/_authenticated/teams/$workspaceId" });
  }
  return workspace;
};
