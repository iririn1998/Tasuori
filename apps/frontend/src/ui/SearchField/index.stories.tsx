import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { SearchField } from "./index.tsx";

const meta = preview.meta({
  component: SearchField,
  args: { "aria-label": "タスクを検索", placeholder: "検索", onChange: fn() },
});

export const Default = meta.story({
  name: "入力すると消去ボタンを表示し、押すと入力を消す",
  play: async ({ args, canvas, userEvent }) => {
    const input = await canvas.findByRole("searchbox", { name: "タスクを検索" });
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();

    await userEvent.type(input, "ログイン");
    await expect(args.onChange).toHaveBeenLastCalledWith("ログイン");

    await userEvent.click(canvas.getByRole("button"));
    await expect(args.onChange).toHaveBeenLastCalledWith("");
    await expect(input).toHaveValue("");
    await expect(input).toHaveFocus();
  },
});
