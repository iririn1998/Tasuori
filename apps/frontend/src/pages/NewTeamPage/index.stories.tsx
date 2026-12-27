import type { StoryContext } from "@storybook/react-vite";
import { expect, mocked } from "storybook/test";
import { fetchInvitations } from "@/api/invitations.ts";
import { ApiError } from "@/api/requestApi.ts";
import { createReceivedInvitation } from "@/test/createReceivedInvitation.ts";
import preview from "../../../.storybook/preview.tsx";
import { createWorkspace } from "./api/createWorkspace.ts";
import { NewTeamPage } from "./index.tsx";

const submitTeam = async ({ canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">) => {
  await userEvent.type(await canvas.findByLabelText("チーム名"), "制作チーム");
  await userEvent.type(canvas.getByLabelText("ID の接頭辞"), "TSK");
  await userEvent.click(canvas.getByRole("button", { name: "作成する" }));
};

const meta = preview.meta({
  component: NewTeamPage,
  beforeEach: () => {
    mocked(fetchInvitations).mockResolvedValue([]);
  },
});

export const Default = meta.story({
  name: "チーム名と ID の接頭辞の入力欄を表示し、チーム名から入力できる",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "チームを作成" })).toBeVisible();
    await expect(canvas.getByLabelText("チーム名")).toHaveFocus();
    await expect(canvas.getByLabelText("ID の接頭辞")).toHaveAccessibleDescription(
      "タスクの ID の先頭に付く英字 2〜5 文字です（例: TSK-12 の TSK）。",
    );
  },
});

export const Pending = meta.story({
  name: "作成中は、処理中と表示する",
  beforeEach: () => {
    mocked(createWorkspace).mockReturnValue(new Promise(() => {}));
  },
  play: async (context) => {
    await submitTeam(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const WithError = meta.story({
  name: "作れなければ、理由を表示する",
  beforeEach: () => {
    mocked(createWorkspace).mockRejectedValue(new ApiError(409, "WORKSPACE_LIMIT_REACHED"));
  },
  play: async (context) => {
    await submitTeam(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "参加できるチームは 20 までです。新しく作るには、ほかのチームから抜けてください。",
    );
  },
});

export const ValidationError = meta.story({
  name: "入力が足りなければ、エラーを表示して作らない",
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("ID の接頭辞"), "T");
    await userEvent.click(canvas.getByRole("button", { name: "作成する" }));
    await expect(canvas.getByText("チーム名を入力してください。")).toBeVisible();
    await expect(canvas.getByText("ID の接頭辞は英字 2〜5 文字で入力してください。")).toBeVisible();
    await expect(createWorkspace).not.toHaveBeenCalled();
  },
});

export const WithInvitations = meta.story({
  name: "招待が届いていれば、チームを作るフォームの上に表示する",
  beforeEach: () => {
    mocked(fetchInvitations).mockResolvedValue([createReceivedInvitation(1)]);
  },
  play: async ({ canvas }) => {
    const button = await canvas.findByRole("button", { name: "チーム 1に参加する" });
    await expect(button).toBeVisible();
    await expect(
      button.compareDocumentPosition(canvas.getByLabelText("チーム名")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  },
});
