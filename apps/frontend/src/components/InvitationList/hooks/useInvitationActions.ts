import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { uniqBy } from "es-toolkit";
import {
  acceptInvitation,
  dismissInvitation,
  restoreInvitation,
  type ReceivedInvitation,
} from "@/api/invitations.ts";
import { invitationsQuery } from "@/api/invitationsQuery.ts";
import { ApiError } from "@/api/requestApi.ts";
import { MAX_WORKSPACES_PER_USER } from "@/api/workspaces.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { queryClient } from "@/queryClient.ts";

type Action = "accept" | "dismiss" | "restore";

const failureMessages: Record<Action, string> = {
  accept: "チームに参加できませんでした。時間をおいて再度お試しください。",
  dismiss: "招待を非表示にできませんでした。時間をおいて再度お試しください。",
  restore: "招待を再表示できませんでした。時間をおいて再度お試しください。",
};

const errorMessageOf = (action: Action, error: unknown) => {
  if (error instanceof ApiError && error.status === 404) {
    return "この招待は、取り消されたか、期限が切れています。";
  }
  if (error instanceof ApiError && error.code === "WORKSPACE_LIMIT_REACHED") {
    return `参加できるチームは ${MAX_WORKSPACES_PER_USER} までです。参加するには、ほかのチームから抜けてください。`;
  }
  return failureMessages[action];
};

export const useInvitationActions = ({ id }: ReceivedInvitation) => {
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const [pendingAction, setPendingAction] = useState<Action | null>(null);

  const run = async (action: Action, request: () => Promise<void>) => {
    setPendingAction(action);
    try {
      await request();
    } catch (error) {
      showSnackbar({ status: "error", message: errorMessageOf(action, error) });
      if (error instanceof ApiError && error.status === 404) {
        await queryClient.invalidateQueries({ queryKey: invitationsQuery.queryKey });
      }
    } finally {
      setPendingAction(null);
    }
  };

  const setDismissed = (dismissed: boolean) =>
    queryClient.setQueryData(invitationsQuery.queryKey, (invitations) =>
      invitations?.map((invitation) =>
        invitation.id === id ? { ...invitation, dismissed } : invitation,
      ),
    );

  const accept = () =>
    run("accept", async () => {
      const workspace = await acceptInvitation(id);
      // 開く前に一覧へ加え、所属の確認で見つからないことがないようにする
      queryClient.setQueryData(
        workspacesQuery.queryKey,
        (workspaces) => workspaces && uniqBy([...workspaces, workspace], (item) => item.id),
      );
      await navigate({ to: "/teams/$workspaceId/tasks", params: { workspaceId: workspace.id } });
      queryClient.setQueryData(invitationsQuery.queryKey, (invitations) =>
        invitations?.filter((invitation) => invitation.id !== id),
      );
    });

  const dismiss = () =>
    run("dismiss", async () => {
      await dismissInvitation(id);
      setDismissed(true);
    });

  const restore = () =>
    run("restore", async () => {
      await restoreInvitation(id);
      setDismissed(false);
    });

  return { accept, dismiss, restore, pendingAction };
};
