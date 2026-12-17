import preview from "../../.storybook/preview.tsx";
import { TextField } from "./TextField.tsx";

const meta = preview.meta({
  component: TextField,
  args: { label: "表示名" },
});

export const Default = meta.story();

export const WithDescription = meta.story({
  args: { description: "チームのメンバーに表示されます。" },
});

export const Invalid = meta.story({
  args: { isInvalid: true, errorMessage: "表示名を入力してください。" },
});

export const Disabled = meta.story({
  args: { isDisabled: true, defaultValue: "田中" },
});
