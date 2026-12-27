import type { Member } from "@/types/workspace.ts";
import { requestApi } from "./requestApi.ts";

// Clerk でアカウントが消された人は、名前も画像も null になる
export type Profile = { userId: string; name: string | null; imageUrl: string | null };

// チームから出した招待。宛先は伏せ字でしか分からない
export type SentInvitation = {
  id: string;
  emailMasked: string;
  expiresAt: string;
  invitedBy: Profile;
};

export type MemberList = {
  members: Profile[];
  invitations: SentInvitation[];
  seats: { used: number; limit: number };
};

// チームのメンバーと、期限内の招待と、使っている枠の数
export const fetchMembers = (workspaceId: string) =>
  requestApi<MemberList>(`/workspaces/${workspaceId}/members`);

// Clerk でアカウントが消された人は、担当者に選べないので含めない
export const toAssignableMembers = ({ members }: MemberList): Member[] =>
  members.flatMap(({ userId, name, imageUrl }) =>
    name === null || imageUrl === null ? [] : [{ id: userId, name, imageUrl }],
  );
