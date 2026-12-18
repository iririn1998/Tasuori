import preview from "../../../.storybook/preview.tsx";
import { TextLink } from "./index.tsx";

const meta = preview.meta({
  component: TextLink,
  args: { href: "#", children: "新規登録" },
});

export const Default = meta.story();
