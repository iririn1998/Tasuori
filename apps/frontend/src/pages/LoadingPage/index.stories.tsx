import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { LoadingPage } from "./index.tsx";

const meta = preview.meta({
  component: LoadingPage,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({
  name: "読み込み中であることを表示する",
  play: async ({ canvas }) => {
    const indicator = await canvas.findByRole("progressbar", { name: "読み込み中" });
    await expect(indicator).toBeVisible();
    await expect(indicator).toHaveTextContent("読み込み中...");
  },
});
