import type { WorkspaceSummary } from "@/api/workspaces.ts";

// 最後に開いたチームは、ユーザーごとに端末へ覚える。サーバーには持たない
const storageKeyOf = (userId: string) => `tasuori:last-workspace:${userId}`;

export const rememberLastWorkspace = (userId: string, workspaceId: string) => {
  localStorage.setItem(storageKeyOf(userId), workspaceId);
};

export const forgetLastWorkspace = (userId: string) => {
  localStorage.removeItem(storageKeyOf(userId));
};

// 最後に開いたチームを返す。記録がないか、もう所属していなければ、記録を捨てて最初に参加したチームを返す
export const pickStartWorkspace = (userId: string, workspaces: WorkspaceSummary[]) => {
  const lastWorkspaceId = localStorage.getItem(storageKeyOf(userId));
  const lastWorkspace = workspaces.find(({ id }) => id === lastWorkspaceId);
  if (!lastWorkspace) {
    forgetLastWorkspace(userId);
  }
  return lastWorkspace ?? workspaces.at(0);
};
