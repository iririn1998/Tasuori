import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { useLiveSuspenseQuery } from "@tanstack/react-db";
import { membersQuery } from "@/api/membersQuery.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import type { Workspace } from "@/types/workspace.ts";
import { useTaskSync } from "./useTaskSync.ts";

export const useWorkspace = (workspaceId: string): Workspace => {
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const workspace = workspaces.find(({ id }) => id === workspaceId);
  // 開いている間に一覧を取り直し、チームから外れていたと分かったとき
  if (!workspace) {
    throw notFound({ routeId: "/_authenticated/teams/$workspaceId" });
  }
  const { data: tasks } = useLiveSuspenseQuery(useTaskSync(workspaceId).open());
  const { data: members } = useSuspenseQuery(membersQuery(workspaceId));
  return { ...workspace, members, tasks };
};
