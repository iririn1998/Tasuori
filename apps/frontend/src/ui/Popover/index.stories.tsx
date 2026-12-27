import { expect, screen, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { Button } from "@/ui/Button/index.tsx";
import { Select } from "@/ui/Select/index.tsx";
import { Popover } from "./index.tsx";

const meta = preview.meta({
  component: Popover,
  args: {
    trigger: <Button variant="secondary">絞り込み</Button>,
    children: (
      <Select
        label="状態"
        labelPosition="top"
        selectionMode="multiple"
        placeholder="すべて"
        items={[
          { id: "todo", label: "Todo" },
          { id: "done", label: "Done" },
        ]}
      />
    ),
  },
});

export const Default = meta.story({
  name: "中の選択肢を閉じてもパネルは残り、Esc で閉じるとボタンにフォーカスを戻す",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "絞り込み" }));
    await expect(await screen.findByRole("dialog", { name: "絞り込み" })).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "すべて 状態" }));
    await userEvent.click(await screen.findByRole("option", { name: "Todo" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    await expect(screen.getByRole("dialog", { name: "絞り込み" })).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // フォーカスは、閉じた後の次の描画でボタンに戻る
    await waitFor(() => expect(canvas.getByRole("button", { name: "絞り込み" })).toHaveFocus());
  },
});
