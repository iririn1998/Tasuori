import { fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { TextButton } from "./index.tsx";

const meta = preview.meta({
  component: TextButton,
  args: { children: "コードを再送する", onPress: fn() },
});

export const Default = meta.story();

export const Pending = meta.story({
  args: { isPending: true },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});
