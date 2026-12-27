import { queryOptions } from "@tanstack/react-query";
import { fetchMembers } from "./members.ts";

export const membersQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "members"],
    queryFn: () => fetchMembers(workspaceId),
  });
