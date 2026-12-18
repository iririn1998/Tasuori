import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { LoginPage } from "./index.tsx";

const meta = preview.meta({
  component: LoginPage,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story();

export const Pending = meta.story({
  args: { isPending: true },
});

export const WithError = meta.story({
  args: { errorMessage: "メールアドレスまたはパスワードが正しくありません。" },
});

export const ValidationError = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user");
    await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));
    await expect(canvas.getByText("メールアドレスの形式で入力してください。")).toBeVisible();
    await expect(canvas.getByText("パスワードを入力してください。")).toBeVisible();
  },
});
