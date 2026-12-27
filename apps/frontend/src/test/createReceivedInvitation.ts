import type { ReceivedInvitation } from "@/api/invitations.ts";

export const createReceivedInvitation = (
  number: number,
  invitation: Partial<ReceivedInvitation> = {},
): ReceivedInvitation => ({
  id: `invitation-${number}`,
  workspace: { id: `workspace-${number}`, name: `チーム ${number}` },
  invitedBy: { userId: "tanaka", name: "田中", imageUrl: "https://img.example.com/tanaka" },
  expiresAt: new Date(2027, 0, 3, 21, 30).toISOString(),
  dismissed: false,
  ...invitation,
});
