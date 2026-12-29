import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { ActiveViewers } from "./index.tsx";

const [tanaka, sato, suzuki] = ["田中", "佐藤", "鈴木"].map((name) => ({
  id: name,
  name,
  imageUrl: "",
}));

const meta = preview.meta({
  component: ActiveViewers,
});

export const One = meta.story({
  name: "ほかの人が 1 人なら、名前を出す",
  args: { viewers: [tanaka] },
  play: async ({ canvas }) => {
    await expect((await canvas.findByText("田中")).parentElement).toHaveTextContent(
      /^田中が閲覧中$/,
    );
  },
});

export const Several = meta.story({
  name: "ほかの人が複数いれば、1 人の名前と残りの人数を出す",
  args: { viewers: [tanaka, sato, suzuki] },
  play: async ({ canvas }) => {
    await expect((await canvas.findByText("田中")).parentElement).toHaveTextContent(
      /^田中ほか 2 人が閲覧中$/,
    );
  },
});

export const LongName = meta.story({
  name: "長い名前は省略し、人数と「閲覧中」は残す",
  args: { viewers: [{ ...tanaka, name: "とても長いニックネーム".repeat(5) }, sato] },
  play: async ({ canvas }) => {
    const name = await canvas.findByText(/^とても長い/);
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    const container = name.parentElement!;
    await expect(container).toHaveTextContent(/ほか 1 人が閲覧中$/);
    await expect(container.scrollWidth).toBe(container.clientWidth);
  },
});

export const Nobody = meta.story({
  name: "ほかに誰もいなければ、何も出さない",
  args: { viewers: [] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/閲覧中/)).not.toBeInTheDocument();
  },
});
