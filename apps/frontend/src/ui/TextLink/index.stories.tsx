import { Link } from "@tanstack/react-router";
import preview from "../../../.storybook/preview.tsx";
import { TextLink } from "./index.tsx";

const meta = preview.meta({
  component: TextLink,
  args: { href: "#", children: "新規登録" },
});

export const Default = meta.story();

export const AsLink = meta.story({
  render: () => (
    <TextLink as={Link} to="/login">
      ログイン画面へ
    </TextLink>
  ),
});
