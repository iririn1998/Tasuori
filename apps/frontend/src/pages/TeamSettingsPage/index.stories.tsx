import { useUser } from "@clerk/react";
import type { StoryContext } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import { fetchMembers, type MemberList, type SentInvitation } from "@/api/members.ts";
import { membersQuery } from "@/api/membersQuery.ts";
import { ApiError } from "@/api/requestApi.ts";
import { queryClient } from "@/queryClient.ts";
import preview from "../../../.storybook/preview.tsx";
import { cancelInvitation, createInvitation } from "./api/invitations.ts";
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

const submitEmail = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  email: string,
) => {
  await userEvent.type(await canvas.findByLabelText("メールアドレス"), email);
  await userEvent.click(canvas.getByRole("button", { name: "招待する" }));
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
    mocked(createInvitation).mockReset();
    mocked(createInvitation).mockResolvedValue(createSentInvitation(9));
    mocked(cancelInvitation).mockReset();
    mocked(cancelInvitation).mockResolvedValue();
    loadMembers({ members: [tanaka, sato], invitations: [createSentInvitation(1)] });
  },
});

export const Default = meta.story({
  name: "招待の入力欄と使っている枠の数、メンバー、招待中の宛先を表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "チーム設定" })).toBeVisible();
    await expect(canvas.getByText("3 / 10 人（招待中を含む）")).toBeVisible();
    await expect(canvas.getByLabelText("メールアドレス")).toHaveAccessibleDescription(
      "招待メールは送られません。このメールアドレスで登録・ログインすると参加できることを、相手に伝えてください。",
    );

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

export const Invite = meta.story({
  name: "招待すると、招待中に加えて入力欄を空に戻し、相手に伝えるよう案内する",
  beforeEach: () => {
    loadMembers({ members: [tanaka], invitations: [] });
    mocked(createInvitation).mockImplementation(async () => {
      const invitation = createSentInvitation(2);
      mockMembers({ members: [tanaka], invitations: [invitation] });
      return invitation;
    });
  },
  play: async (context) => {
    const { canvas } = context;
    await expect(await canvas.findByText("招待中の人はいません。")).toBeVisible();
    await submitEmail(context, "m2@example.com");
    await expect(await canvas.findByText("m2***@example.com")).toBeVisible();
    await expect(createInvitation).toHaveBeenCalledExactlyOnceWith("workspace-1", "m2@example.com");
    await expect(await canvas.findByRole("status")).toHaveTextContent(
      "招待しました。招待メールは送られないので、相手に直接伝えてください。",
    );
    await expect(canvas.getByText("2 / 10 人（招待中を含む）")).toBeVisible();
    await expect(canvas.getByLabelText("メールアドレス")).toHaveValue("");
  },
});

export const InviteError = meta.story({
  name: "招待できなければ、理由を表示して入力を残す",
  beforeEach: () => {
    mocked(createInvitation).mockRejectedValue(new ApiError(409, "ALREADY_INVITED"));
  },
  play: async (context) => {
    await submitEmail(context, "m1@example.com");
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "このメールアドレスは、すでに招待しています。",
    );
    await expect(context.canvas.getByLabelText("メールアドレス")).toHaveValue("m1@example.com");
  },
});

export const ValidationError = meta.story({
  name: "メールアドレスの形式でなければ、エラーを表示して招待しない",
  play: async (context) => {
    await submitEmail(context, "m1");
    await expect(
      context.canvas.getByText("メールアドレスの形式で入力してください。"),
    ).toBeVisible();
    await expect(createInvitation).not.toHaveBeenCalled();
  },
});

export const Inviting = meta.story({
  name: "招待の途中は、処理中と表示する",
  beforeEach: () => {
    mocked(createInvitation).mockReturnValue(new Promise(() => {}));
  },
  play: async (context) => {
    await submitEmail(context, "m2@example.com");
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const Full = meta.story({
  name: "定員に達していたら、理由を示して招待できないようにする",
  beforeEach: () => {
    loadMembers({
      members: [tanaka, sato],
      invitations: Array.from({ length: 8 }, (_, i) => createSentInvitation(i + 1)),
    });
  },
  play: async ({ canvas }) => {
    const field = await canvas.findByLabelText("メールアドレス");
    await expect(field).toBeDisabled();
    await expect(field).toHaveAccessibleDescription(
      "定員の 10 人に達しているため、招待できません。",
    );
    await expect(canvas.getByRole("button", { name: "招待する" })).toBeDisabled();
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
    await expect(canvas.getByText("2 / 10 人（招待中を含む）")).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "招待中" })).toHaveFocus();
  },
});
