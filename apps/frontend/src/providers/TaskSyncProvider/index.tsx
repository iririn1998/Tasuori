import type { ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { getTaskSyncRegistry } from "@/sync/taskSyncRegistries.ts";
import { TaskSyncContext } from "./context.ts";

type TaskSyncProviderProps = {
  userId: string;
  children: ReactNode;
};

export const TaskSyncProvider = ({ userId, children }: TaskSyncProviderProps) => {
  const registry = getTaskSyncRegistry(userId);
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  registry.resume(workspaces.map(({ id }) => id));

  return <TaskSyncContext value={registry}>{children}</TaskSyncContext>;
};
