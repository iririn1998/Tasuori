import { expect, fn, screen } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { Dialog } from "./index.tsx";

const meta = preview.meta({
  component: Dialog,
  args: {
    title: "タスクを作成",
    isOpen: true,
    onOpenChange: fn(),
    children: "タスク名を入力してください。",
  },
});

export const Default = meta.story({
  name: "見出しをダイアログの名前にし、Escape で閉じる",
  play: async ({ args, userEvent }) => {
    await expect(await screen.findByRole("dialog", { name: "タスクを作成" })).toHaveTextContent(
      "タスク名を入力してください。",
    );
    await userEvent.keyboard("{Escape}");
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
  },
});
