import type { ReactNode } from "react";
import { useAuth } from "@clerk/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { startRealtimeConnection } from "@/realtime/realtimeConnections.ts";
import { getTaskSyncRegistry } from "@/sync/taskSyncRegistries.ts";
import { TaskSyncContext } from "./context.ts";
import { rejectionMessage } from "./rejectionMessage.ts";

type TaskSyncProviderProps = {
  userId: string;
  children: ReactNode;
};

export const TaskSyncProvider = ({ userId, children }: TaskSyncProviderProps) => {
  const { isLoaded, userId: signedInUserId } = useAuth();
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const { showSnackbar } = useSnackbar();
  const router = useRouter();

  // ログアウトした後、ログイン画面へ移る前に描き直されても、止めた同期を作り直さない。
  // ログアウトの途中で認証状態が一時的に未確定になる間は、そのまま出す
  if (isLoaded && signedInUserId !== userId) {
    return null;
  }

  const registry = getTaskSyncRegistry(userId);
  registry.applyWorkspaceIds(workspaces.map(({ id }) => id));
  registry.setListeners({
    onRejected: (change) => showSnackbar({ status: "error", message: rejectionMessage(change) }),
    onTeamLeft: () =>
      showSnackbar({
        status: "error",
        message: "チームから外れたため、送れなかった変更は破棄されました。",
      }),
  });

  startRealtimeConnection(userId, router);

  return <TaskSyncContext value={registry}>{children}</TaskSyncContext>;
};
