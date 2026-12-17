import { fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { LoginPage } from "./LoginPage.tsx";

const meta = preview.meta({
  component: LoginPage,
  args: { onSubmit: fn() },
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story();

export const Pending = meta.story({
  args: { isPending: true },
});

export const WithError = meta.story({
  args: { errorMessage: "メールアドレスまたはパスワードが正しくありません。" },
});
