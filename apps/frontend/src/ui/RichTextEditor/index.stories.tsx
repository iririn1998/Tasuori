import { expect } from "storybook/test";
import { Doc } from "yjs";
import preview from "../../../.storybook/preview.tsx";
import { RichTextEditor } from "./index.tsx";

const meta = preview.meta({
  component: RichTextEditor,
  args: { "aria-label": "詳細" },
});

export const Default = meta.story({
  name: "Markdown の記法で入力すると、書式を付けて保存する",
  args: { fragment: new Doc().getXmlFragment("description") },
  play: async ({ args, canvas, userEvent }) => {
    const editor = await canvas.findByRole("textbox", { name: "詳細" });
    await userEvent.click(editor);
    await userEvent.keyboard("## 方針{Enter}- メール{Enter}パスワード{Enter}{Enter}**必須**です");
    await expect(canvas.getByRole("heading", { level: 2, name: "方針" })).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
    await expect(canvas.getByText("必須").tagName).toBe("STRONG");
    await expect(args.fragment.toJSON()).toContain("パスワード");
  },
});
