import { expect, mocked, waitFor, within } from "storybook/test";
import {
  acceptInvitation,
  dismissInvitation,
  fetchInvitations,
  restoreInvitation,
} from "@/api/invitations.ts";
import { ApiError } from "@/api/requestApi.ts";
import { queryClient } from "@/queryClient.ts";
import { createReceivedInvitation } from "@/test/createReceivedInvitation.ts";
import preview from "../../../.storybook/preview.tsx";
import { InvitationsPage } from "./index.tsx";

const design = createReceivedInvitation(1, {
  workspace: { id: "workspace-1", name: "制作チーム" },
});
const planning = createReceivedInvitation(2, {
  workspace: { id: "workspace-2", name: "企画チーム" },
  invitedBy: { userId: "deleted", name: null, imageUrl: null },
});

const meta = preview.meta({
  component: InvitationsPage,
  beforeEach: () => {
    mocked(fetchInvitations).mockResolvedValue([design, planning]);
    mocked(acceptInvitation).mockReset();
    mocked(dismissInvitation).mockReset();
    mocked(dismissInvitation).mockResolvedValue();
    mocked(restoreInvitation).mockReset();
    mocked(restoreInvitation).mockResolvedValue();
  },
});

export const Default = meta.story({
  name: "届いた招待のチーム名・期限・招待した人を表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "届いた招待" })).toBeVisible();
    const [first, second] = await canvas.findAllByRole("listitem");
    await expect(first).toHaveTextContent("制作チーム1月3日 21:30 まで・田中が招待");
    // 招待した人のアカウントが消されていれば、期限だけを出す
    await expect(second).toHaveTextContent("企画チーム1月3日 21:30 まで");
    await expect(second).not.toHaveTextContent("が招待");
    await expect(canvas.getByRole("button", { name: "制作チームに参加する" })).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "制作チームの招待を非表示にする" }),
    ).toBeVisible();
  },
});

export const Empty = meta.story({
  name: "招待がなければ、招待されたメールアドレスでログインするよう案内する",
  beforeEach: () => {
    mocked(fetchInvitations).mockResolvedValue([]);
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText(
        "届いている招待はありません。招待されたメールアドレスでログインすると、ここに表示されます。",
      ),
    ).toBeVisible();
  },
});

export const DismissAndRestore = meta.story({
  name: "招待を非表示にすると下へまとめ、再表示すると元に戻し、フォーカスは一覧に残す",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "制作チームの招待を非表示にする" }),
    );
    const dismissed = await canvas.findByRole("region", { name: "非表示にした招待" });
    await expect(within(dismissed).getByRole("listitem")).toHaveTextContent("制作チーム");
    await expect(
      canvas.queryByRole("button", { name: "制作チームに参加する" }),
    ).not.toBeInTheDocument();
    await expect(dismissInvitation).toHaveBeenCalledExactlyOnceWith("invitation-1");
    await expect(canvas.getByRole("group", { name: "自分宛ての招待" })).toHaveFocus();

    await userEvent.click(canvas.getByRole("button", { name: "制作チームの招待を再表示する" }));
    await expect(await canvas.findByRole("button", { name: "制作チームに参加する" })).toBeVisible();
    await expect(dismissed).not.toBeInTheDocument();
    await expect(restoreInvitation).toHaveBeenCalledExactlyOnceWith("invitation-1");
    await expect(canvas.getByRole("group", { name: "自分宛ての招待" })).toHaveFocus();
  },
});

export const Accepting = meta.story({
  name: "参加の途中は処理中と表示し、その招待を非表示にできないようにする",
  beforeEach: () => {
    mocked(acceptInvitation).mockReturnValue(new Promise(() => {}));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "制作チームに参加する" }));
    await expect(await canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "制作チームの招待を非表示にする" }),
    ).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "企画チームに参加する" })).toBeEnabled();
  },
});

export const Revoked = meta.story({
  name: "招待が取り消されていたら、そのことを伝えて一覧から消す",
  beforeEach: () => {
    mocked(acceptInvitation).mockImplementation(async () => {
      mocked(fetchInvitations).mockResolvedValue([planning]);
      throw new ApiError(404);
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "制作チームに参加する" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "この招待は、取り消されたか、期限が切れています。",
    );
    await waitFor(() => expect(canvas.queryByText("制作チーム")).not.toBeInTheDocument());
    await expect(canvas.getByText("企画チーム")).toBeVisible();
  },
});

export const LoadError = meta.story({
  name: "招待を読み込めなければ、もう一度読み込める",
  beforeEach: () => {
    mocked(fetchInvitations).mockRejectedValue(new ApiError(500));
    const defaultOptions = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({ queries: { retry: false } });
    return () => queryClient.setDefaultOptions(defaultOptions);
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("招待を読み込めませんでした。")).toBeVisible();

    mocked(fetchInvitations).mockResolvedValue([design]);
    await userEvent.click(canvas.getByRole("button", { name: "もう一度読み込む" }));
    await expect(await canvas.findByText("制作チーム")).toBeVisible();
  },
});
