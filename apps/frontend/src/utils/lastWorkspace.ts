import type { WorkspaceSummary } from "@/api/workspaces.ts";

// 最後に開いたチームは、ユーザーごとに端末へ覚える。サーバーには持たない
const storageKeyOf = (userId: string) => `tasuori:last-workspace:${userId}`;

export const rememberLastWorkspace = (userId: string, workspaceId: string) => {
  localStorage.setItem(storageKeyOf(userId), workspaceId);
};

export const forgetLastWorkspace = (userId: string) => {
  localStorage.removeItem(storageKeyOf(userId));
};

export const readLastWorkspaceId = (userId: string) => localStorage.getItem(storageKeyOf(userId));

// 記録したチームを返す。記録がないか、もう所属していなければ、最初に参加したチームを返す
export const findStartWorkspace = (
  workspaces: WorkspaceSummary[],
  lastWorkspaceId: string | null,
) => workspaces.find(({ id }) => id === lastWorkspaceId) ?? workspaces.at(0);

// findStartWorkspace と同じチームを返し、もう所属していないチームの記録は捨てる
export const pickStartWorkspace = (userId: string, workspaces: WorkspaceSummary[]) => {
  const lastWorkspaceId = readLastWorkspaceId(userId);
  if (!workspaces.some(({ id }) => id === lastWorkspaceId)) {
    forgetLastWorkspace(userId);
  }
  return findStartWorkspace(workspaces, lastWorkspaceId);
};
