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

export const Disabled = meta.story({
  args: { isDisabled: true },
});
