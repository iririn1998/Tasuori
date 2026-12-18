import preview from "../../../.storybook/preview.tsx";
import { Button } from "./index.tsx";

const meta = preview.meta({
  component: Button,
  args: { children: "保存する" },
});

export const Default = meta.story();

export const Pending = meta.story({
  args: { isPending: true },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});

export const AsLink = meta.story({
  render: () => (
    <Button as="a" href="#">
      ログイン画面へ
    </Button>
  ),
});

export const Render = meta.story({
  render: () => <Button render={(props) => <a href="#" {...props} />}>ログイン画面へ</Button>,
});
