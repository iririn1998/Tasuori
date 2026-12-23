import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { InternalServerErrorPage } from "./index.tsx";

const meta = preview.meta({
  component: InternalServerErrorPage,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: "エラーが発生しました" }),
    ).toBeVisible();
    await expect(canvas.getByRole("button", { name: "再読み込み" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "ホームに戻る" })).toHaveAttribute("href", "/");
  },
});
