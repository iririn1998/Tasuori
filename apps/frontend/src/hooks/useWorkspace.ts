import { useSuspenseQuery } from "@tanstack/react-query";
import { useLiveSuspenseQuery } from "@tanstack/react-db";
import { toAssignableMembers } from "@/api/members.ts";
import { membersQuery } from "@/api/membersQuery.ts";
import type { Workspace } from "@/types/workspace.ts";
import { useTaskSync } from "./useTaskSync.ts";
import { useWorkspaceSummary } from "./useWorkspaceSummary.ts";

export const useWorkspace = (workspaceId: string): Workspace => {
  const workspace = useWorkspaceSummary(workspaceId);
  const { data: tasks } = useLiveSuspenseQuery(useTaskSync(workspaceId).open());
  const { data: members } = useSuspenseQuery({
    ...membersQuery(workspaceId),
    select: toAssignableMembers,
  });
  return { ...workspace, members, tasks };
};
