import type { Member } from "@/types/workspace.ts";
import { requestApi } from "./requestApi.ts";

type MemberList = {
  members: { userId: string; name: string | null; imageUrl: string | null }[];
};

// チームのメンバー。Clerk でアカウントが消された人は、担当者に選べないので含めない
export const fetchMembers = async (workspaceId: string): Promise<Member[]> => {
  const { members } = await requestApi<MemberList>(`/workspaces/${workspaceId}/members`);
  return members.flatMap(({ userId, name, imageUrl }) =>
    name === null || imageUrl === null ? [] : [{ id: userId, name, imageUrl }],
  );
};
