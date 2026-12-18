import preview from "../../../.storybook/preview.tsx";
import { TextLink } from "./index.tsx";

const meta = preview.meta({
  component: TextLink,
  args: { to: "/login", children: "ログイン画面へ" },
});

export const Default = meta.story();
