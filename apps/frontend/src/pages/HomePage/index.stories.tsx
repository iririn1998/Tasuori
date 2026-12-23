import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { HomePage } from "./index.tsx";

const meta = preview.meta({
  component: HomePage,
});

export const Default = meta.story({
  name: "見出しを表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "ホーム" })).toBeVisible();
  },
});
