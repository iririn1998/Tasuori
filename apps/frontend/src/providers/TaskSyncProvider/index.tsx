import type { ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { getTaskSyncRegistry } from "@/sync/taskSyncRegistries.ts";
import { TaskSyncContext } from "./context.ts";
import { rejectionMessage } from "./rejectionMessage.ts";

type TaskSyncProviderProps = {
  userId: string;
  children: ReactNode;
};

export const TaskSyncProvider = ({ userId, children }: TaskSyncProviderProps) => {
  const registry = getTaskSyncRegistry(userId);
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const { showSnackbar } = useSnackbar();
  registry.resume(workspaces.map(({ id }) => id));
  registry.setRejectionListener((change) =>
    showSnackbar({ status: "error", message: rejectionMessage(change) }),
  );

  return <TaskSyncContext value={registry}>{children}</TaskSyncContext>;
};
