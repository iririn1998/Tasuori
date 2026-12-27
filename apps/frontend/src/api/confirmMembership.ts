import { queryClient } from "@/queryClient.ts";
import { workspacesQuery } from "./workspacesQuery.ts";

// チームの一覧を取り直して、まだ所属しているかを確かめる。取り直した一覧は画面にも出す
export const confirmMembership = async (workspaceId: string) => {
  const workspaces = await queryClient.fetchQuery({ ...workspacesQuery, staleTime: 0 });
  return workspaces.some(({ id }) => id === workspaceId);
};
