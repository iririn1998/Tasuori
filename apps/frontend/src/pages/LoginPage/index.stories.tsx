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
