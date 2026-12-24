import { fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { Checkbox } from "./index.tsx";

const meta = preview.meta({
  component: Checkbox,
  args: { children: "完了したタスクも表示する", onChange: fn() },
});

export const Default = meta.story();

export const Selected = meta.story({
  args: { defaultSelected: true },
});

export const Indeterminate = meta.story({
  args: { isIndeterminate: true },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});
