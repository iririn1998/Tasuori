import { Link } from "@tanstack/react-router";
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
    <Button as={Link} to="/login">
      ログイン画面へ
    </Button>
  ),
});

export const AsLinkDisabled = meta.story({
  render: () => (
    <Button as={Link} to="/login" disabled>
      ログイン画面へ
    </Button>
  ),
});
