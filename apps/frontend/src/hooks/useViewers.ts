import { useSyncExternalStore } from "react";
import { useAuth } from "@clerk/react";
import { presenceStore } from "@/realtime/presenceStore.ts";
import type { Member, Workspace } from "@/types/workspace.ts";

// 同じチームを開いている、ほかのメンバー。taskId を渡せば、同じタスクを開いている人に絞る
export const useViewers = ({ id, members }: Workspace, taskId?: string): Member[] => {
  const { userId } = useAuth();
  const presence = useSyncExternalStore(presenceStore.subscribe, presenceStore.getSnapshot);

  if (presence?.workspaceId !== id) {
    return [];
  }
  const viewerIds = new Set(
    presence.viewers
      .filter((viewer) => taskId === undefined || viewer.taskId === taskId)
      .map((viewer) => viewer.userId),
  );
  return members.filter((member) => member.id !== userId && viewerIds.has(member.id));
};
