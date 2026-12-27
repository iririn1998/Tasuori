import type { SentInvitation } from "@/api/members.ts";
import { requestApi } from "@/api/requestApi.ts";

// 応答は、宛先の人が登録しているかどうかで変わらない
export const createInvitation = (workspaceId: string, email: string) =>
  requestApi<Omit<SentInvitation, "invitedBy">>(`/workspaces/${workspaceId}/invitations`, {
    method: "POST",
    body: { email },
  });

export const cancelInvitation = (workspaceId: string, invitationId: string) =>
  requestApi<void>(`/workspaces/${workspaceId}/invitations/${invitationId}`, { method: "DELETE" });
