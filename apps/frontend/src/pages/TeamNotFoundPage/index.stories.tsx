import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { TeamNotFoundPage } from "./index.tsx";

const meta = preview.meta({
  component: TeamNotFoundPage,
});

export const Default = meta.story({
  name: "チームが見つからないことと、ホームに戻るリンクを表示する",
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: "チームが見つかりません" }),
    ).toBeVisible();
    await expect(canvas.getByRole("link", { name: "ホームに戻る" })).toHaveAttribute("href", "/");
  },
});
