import { requestApi } from "./requestApi.ts";

export type WorkspaceSummary = { id: string; name: string; idPrefix: string };

// 所属チームの一覧。参加した順に並ぶ
export const fetchWorkspaces = async () => {
  const { workspaces } = await requestApi<{ workspaces: WorkspaceSummary[] }>("/workspaces");
  return workspaces;
};
