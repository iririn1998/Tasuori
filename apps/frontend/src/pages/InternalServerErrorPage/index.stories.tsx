import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { InternalServerErrorPage } from "./index.tsx";

const meta = preview.meta({
  component: InternalServerErrorPage,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({
  name: "エラーが発生したことと、ホームに戻るリンクを表示する",
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: "エラーが発生しました" }),
    ).toBeVisible();
    await expect(canvas.getByRole("link", { name: "ホームに戻る" })).toHaveAttribute("href", "/");
  },
});

export const Reload = meta.story({
  name: "再読み込みを押すと、ページを再読み込みする",
  play: async ({ canvas, userEvent }) => {
    const handleNavigate = fn((event: NavigateEvent) => event.preventDefault());
    window.navigation.addEventListener("navigate", handleNavigate, { once: true });
    await userEvent.click(await canvas.findByRole("button", { name: "再読み込み" }));
    await expect(handleNavigate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ navigationType: "reload" }),
    );
  },
});
