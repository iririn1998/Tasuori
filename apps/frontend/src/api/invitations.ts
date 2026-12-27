import type { Profile } from "./members.ts";
import { requestApi } from "./requestApi.ts";
import type { WorkspaceSummary } from "./workspaces.ts";

// 自分宛てに届いた招待。非表示にしたものも含む
export type ReceivedInvitation = {
  id: string;
  workspace: { id: string; name: string };
  invitedBy: Profile;
  expiresAt: string;
  dismissed: boolean;
};

export const fetchInvitations = async () => {
  const { invitations } = await requestApi<{ invitations: ReceivedInvitation[] }>("/invitations");
  return invitations;
};

// 参加したチームを返す
export const acceptInvitation = (invitationId: string) =>
  requestApi<WorkspaceSummary>(`/invitations/${invitationId}/accept`, { method: "POST" });

export const dismissInvitation = (invitationId: string) =>
  requestApi<void>(`/invitations/${invitationId}/dismissal`, { method: "PUT" });

export const restoreInvitation = (invitationId: string) =>
  requestApi<void>(`/invitations/${invitationId}/dismissal`, { method: "DELETE" });
