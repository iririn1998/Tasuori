import { requestApi } from "@/api/requestApi.ts";

export const cancelInvitation = (workspaceId: string, invitationId: string) =>
  requestApi<void>(`/workspaces/${workspaceId}/invitations/${invitationId}`, { method: "DELETE" });
