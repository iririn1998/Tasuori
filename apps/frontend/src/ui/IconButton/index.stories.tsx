import { fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import CloseIcon from "@/assets/close.svg?react";
import { IconButton } from "./index.tsx";

const meta = preview.meta({
  component: IconButton,
  args: { icon: CloseIcon, "aria-label": "閉じる", onPress: fn() },
});

export const Default = meta.story();

export const Small = meta.story({
  args: { size: "small" },
});

export const Large = meta.story({
  args: { size: "large" },
});

export const Secondary = meta.story({
  args: { variant: "secondary" },
});

export const Tertiary = meta.story({
  args: { variant: "tertiary" },
});

export const Pending = meta.story({
  args: { isPending: true },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});
