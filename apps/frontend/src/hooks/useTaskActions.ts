import { useTaskSync } from "./useTaskSync.ts";

export const useTaskActions = (workspaceId: string) => useTaskSync(workspaceId).actions;
