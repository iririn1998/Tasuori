import preview from "../../../.storybook/preview.tsx";
import { TextLink } from "./index.tsx";

const meta = preview.meta({
  component: TextLink,
  args: { href: "#", children: "新規登録" },
});

export const Default = meta.story();

export const AsLink = meta.story({
  render: () => (
    <TextLink as="a" href="#">
      ログイン画面へ
    </TextLink>
  ),
});

export const Render = meta.story({
  render: () => <TextLink render={(props) => <a href="#" {...props} />}>ログイン画面へ</TextLink>,
});
