import { useState } from "react";
import { membersQuery } from "@/api/membersQuery.ts";
import { ApiError } from "@/api/requestApi.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { queryClient } from "@/queryClient.ts";
import { cancelInvitation } from "../api/invitations.ts";

export const useCancelInvitation = (workspaceId: string, invitationId: string) => {
  const { showSnackbar } = useSnackbar();
  const [isCanceling, setIsCanceling] = useState(false);

  const cancel = async () => {
    setIsCanceling(true);
    try {
      await cancelInvitation(workspaceId, invitationId);
      showSnackbar({ status: "success", message: "招待を取り消しました。" });
      await queryClient.invalidateQueries({ queryKey: membersQuery(workspaceId).queryKey });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        showSnackbar({
          status: "error",
          message: "この招待は、すでに参加されたか、取り消されたか、期限が切れています。",
        });
        // チームから外れていた場合にも画面を切り替えられるよう、所属チームの一覧から取り直す
        await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
      } else {
        showSnackbar({
          status: "error",
          message: "招待を取り消せませんでした。時間をおいて再度お試しください。",
        });
      }
    } finally {
      setIsCanceling(false);
    }
  };

  return { cancel, isCanceling };
};
