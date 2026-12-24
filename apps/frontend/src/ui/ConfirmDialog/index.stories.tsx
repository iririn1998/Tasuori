import { expect, fn, screen } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { ConfirmDialog } from "./index.tsx";

const meta = preview.meta({
  component: ConfirmDialog,
  args: {
    title: "タスクを削除しますか?",
    children: "削除したタスクは元に戻せません。",
    confirmLabel: "削除する",
    isOpen: true,
    onOpenChange: fn(),
    onConfirm: fn(),
  },
});

export const Default = meta.story({
  name: "誤って実行しないよう、キャンセルにフォーカスして開く",
  play: async ({ args, userEvent }) => {
    await expect(
      await screen.findByRole("alertdialog", { name: "タスクを削除しますか?" }),
    ).toBeVisible();
    await expect(screen.getByRole("button", { name: "キャンセル" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
    await expect(args.onConfirm).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "削除する" }));
    await expect(args.onConfirm).toHaveBeenCalledOnce();
  },
});
