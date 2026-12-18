import { fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import CloseIcon from "../../assets/close.svg?react";
import { IconButton } from "./index.tsx";

const meta = preview.meta({
  component: IconButton,
  args: { icon: CloseIcon, label: "閉じる", onPress: fn() },
});

export const Default = meta.story();

export const Small = meta.story({
  args: { size: "small" },
});

export const Large = meta.story({
  args: { size: "large" },
});

export const Primary = meta.story({
  args: { variant: "primary" },
});

export const Secondary = meta.story({
  args: { variant: "secondary" },
});

export const Tertiary = meta.story({
  args: { variant: "tertiary" },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});
