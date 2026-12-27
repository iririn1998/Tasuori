import { use } from "react";
import { TaskSyncContext } from "@/providers/TaskSyncProvider/context.ts";

export const useTaskSync = (workspaceId: string) => {
  const registry = use(TaskSyncContext);
  if (!registry) {
    throw new Error("useTaskSync は TaskSyncProvider の内側で使ってください。");
  }
  return registry.get(workspaceId);
};
