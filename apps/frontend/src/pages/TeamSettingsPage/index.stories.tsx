import { useUser } from "@clerk/react";
import { expect, mocked, within } from "storybook/test";
import { fetchMembers, type MemberList } from "@/api/members.ts";
import { membersQuery } from "@/api/membersQuery.ts";
import { queryClient } from "@/queryClient.ts";
import preview from "../../../.storybook/preview.tsx";
import { TeamSettingsPage } from "./index.tsx";

const createProfile = (userId: string, name: string, color: string) => ({
  userId,
  name,
  imageUrl: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${color}"/></svg>`,
  )}`,
});

const tanaka = createProfile("tanaka", "田中", "#0d7a61");
const sato = createProfile("sato", "佐藤", "#b45309");
const deleted = { userId: "deleted", name: null, imageUrl: null };

// ルートの loader と同じく、表示する前に読み込んでおく
const loadMembers = (members: MemberList["members"]) => {
  const list = { members, invitations: [], seats: { used: members.length, limit: 10 } };
  mocked(fetchMembers).mockResolvedValue(list);
  queryClient.setQueryData(membersQuery("workspace-1").queryKey, list);
};

const meta = preview.meta({
  component: TeamSettingsPage,
  args: { workspace: { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" } },
  beforeEach: () => {
    mocked(useUser).mockReturnValue({
      isLoaded: true,
      isSignedIn: true,
      user: { id: "tanaka" },
    } as unknown as ReturnType<typeof useUser>);
    loadMembers([tanaka, sato]);
  },
});

export const Default = meta.story({
  name: "メンバーを表示し、自分に印を付ける",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "チーム設定" })).toBeVisible();
    const members = within(canvas.getByRole("region", { name: "メンバー" }));
    await expect(members.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "田中（自分）",
      "佐藤",
    ]);
  },
});

export const DeletedAccounts = meta.story({
  name: "アカウントが消された人も、メンバーには残す",
  beforeEach: () => {
    loadMembers([tanaka, deleted]);
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("削除されたユーザー")).toBeVisible();
  },
});
