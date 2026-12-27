import { useUser } from "@clerk/react";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import { fetchMembers, type MemberList, type SentInvitation } from "@/api/members.ts";
import { membersQuery } from "@/api/membersQuery.ts";
import { queryClient } from "@/queryClient.ts";
import preview from "../../../.storybook/preview.tsx";
import { cancelInvitation } from "./api/invitations.ts";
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

const createSentInvitation = (
  number: number,
  invitation: Partial<SentInvitation> = {},
): SentInvitation => ({
  id: `invitation-${number}`,
  emailMasked: `m${number}***@example.com`,
  expiresAt: new Date(2027, 0, 3, 21, 30).toISOString(),
  invitedBy: tanaka,
  ...invitation,
});

const mockMembers = ({ members, invitations }: Pick<MemberList, "members" | "invitations">) => {
  const list = {
    members,
    invitations,
    seats: { used: members.length + invitations.length, limit: 10 },
  };
  mocked(fetchMembers).mockResolvedValue(list);
  return list;
};

// ルートの loader と同じく、表示する前に読み込んでおく
const loadMembers = (list: Pick<MemberList, "members" | "invitations">) => {
  queryClient.setQueryData(membersQuery("workspace-1").queryKey, mockMembers(list));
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
    mocked(cancelInvitation).mockReset();
    mocked(cancelInvitation).mockResolvedValue();
    loadMembers({ members: [tanaka, sato], invitations: [createSentInvitation(1)] });
  },
});

export const Default = meta.story({
  name: "メンバーと、招待中の宛先を表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "チーム設定" })).toBeVisible();
    const members = within(canvas.getByRole("region", { name: "メンバー" }));
    await expect(members.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "田中（自分）",
      "佐藤",
    ]);

    const invitations = within(canvas.getByRole("region", { name: "招待中" }));
    await expect(invitations.getByRole("listitem")).toHaveTextContent(
      "m1***@example.com1月3日 21:30 まで・田中が招待",
    );
  },
});

export const DeletedAccounts = meta.story({
  name: "アカウントが消された人は、メンバーには残し、招待した人としては出さない",
  beforeEach: () => {
    loadMembers({
      members: [tanaka, deleted],
      invitations: [createSentInvitation(1, { invitedBy: deleted })],
    });
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("削除されたユーザー")).toBeVisible();
    await expect(canvas.getByText("1月3日 21:30 まで")).toBeVisible();
  },
});

export const Cancel = meta.story({
  name: "確認してから招待を取り消し、フォーカスを見出しへ移す",
  beforeEach: () => {
    mocked(cancelInvitation).mockImplementation(async () => {
      mockMembers({ members: [tanaka, sato], invitations: [] });
    });
  },
  play: async ({ canvas, userEvent }) => {
    const name = "m1***@example.com への招待を取り消す";
    await userEvent.click(await canvas.findByRole("button", { name }));
    await screen.findByRole("alertdialog", { name: "招待を取り消しますか？" });
    await userEvent.click(screen.getByRole("button", { name: "キャンセル" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await expect(cancelInvitation).not.toHaveBeenCalled();

    await userEvent.click(canvas.getByRole("button", { name }));
    await userEvent.click(await screen.findByRole("button", { name: "招待を取り消す" }));
    await expect(await canvas.findByText("招待中の人はいません。")).toBeVisible();
    await expect(cancelInvitation).toHaveBeenCalledExactlyOnceWith("workspace-1", "invitation-1");
    await expect(canvas.getByRole("heading", { name: "招待中" })).toHaveFocus();
  },
});
