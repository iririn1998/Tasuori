import { useSyncExternalStore } from "react";
import { readLastWorkspaceId } from "@/utils/lastWorkspace.ts";

// 別のタブでチームを開いたときも追従する
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

export const useLastWorkspaceId = (userId: string | null | undefined) =>
  useSyncExternalStore(subscribe, () => (userId ? readLastWorkspaceId(userId) : null));
