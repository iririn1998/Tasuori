import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { LoadingPage } from "./index.tsx";

const meta = preview.meta({
  component: LoadingPage,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("progressbar", { name: "読み込み中" })).toBeVisible();
  },
});
