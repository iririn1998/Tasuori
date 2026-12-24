import { expect, fn, screen } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { Select } from "./index.tsx";

const items = [
  { id: "todo", label: "Todo" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
];

const meta = preview.meta({
  component: Select,
  args: { label: "状態", items, placeholder: "すべて", onChange: fn() },
});

export const Default = meta.story({
  name: "1 つ選ぶと、選択肢を閉じて選んだ値を表示する",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "すべて 状態" }));
    await userEvent.click(await screen.findByRole("option", { name: "Done" }));
    await expect(args.onChange).toHaveBeenLastCalledWith("done");
    await expect(await canvas.findByRole("button", { name: "Done 状態" })).toBeVisible();
    await expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  },
});

export const Multiple = meta.story({
  name: "複数選択なら、選択肢を開いたまま続けて選ぶ",
  args: { selectionMode: "multiple" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "すべて 状態" }));
    await userEvent.click(await screen.findByRole("option", { name: "Todo" }));
    await userEvent.click(screen.getByRole("option", { name: "Done" }));
    await expect(args.onChange).toHaveBeenLastCalledWith(["todo", "done"]);
    await expect(screen.getByRole("listbox")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect(await canvas.findByRole("button", { name: "Todo、Done 状態" })).toBeVisible();
  },
});

export const Colored = meta.story({
  name: "選択肢に色があれば、選んだ値にも色を付ける",
  args: {
    label: "タグ",
    labelPosition: "top",
    selectionMode: "multiple",
    defaultValue: ["auth", "test"],
    items: [
      { id: "auth", label: "認証", color: "#0d7a61" },
      { id: "test", label: "テスト", color: "#b45309" },
    ],
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: /認証.*テスト.*タグ/ })).toBeVisible();
  },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});
