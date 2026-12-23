import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { TextField } from "./index.tsx";

const meta = preview.meta({
  component: TextField,
  args: { label: "表示名" },
});

export const Default = meta.story({
  name: "パスワード以外では、表示を切り替えるボタンを出さない",
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("表示名")).toBeVisible();
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
});

export const WithDescription = meta.story({
  args: { description: "チームのメンバーに表示されます。" },
});

export const Invalid = meta.story({
  args: { isInvalid: true, errorMessage: "表示名を入力してください。" },
});

export const Disabled = meta.story({
  args: { isDisabled: true, defaultValue: "田中" },
});

export const Password = meta.story({
  name: "パスワードの表示と非表示を切り替える",
  args: { label: "パスワード", type: "password", defaultValue: "password123" },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByLabelText("パスワード");
    await expect(input).toHaveAttribute("type", "password");
    await userEvent.click(canvas.getByRole("button", { name: "パスワードを表示する" }));
    await expect(input).toHaveAttribute("type", "text");
    await userEvent.click(canvas.getByRole("button", { name: "パスワードを隠す" }));
    await expect(input).toHaveAttribute("type", "password");
  },
});

export const PasswordDisabled = meta.story({
  name: "無効なら、パスワードの表示も切り替えられない",
  args: { label: "パスワード", type: "password", isDisabled: true, defaultValue: "password123" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "パスワードを表示する" })).toBeDisabled();
  },
});
