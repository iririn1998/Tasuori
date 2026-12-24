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

export const InlineMarks = meta.story({
  name: "空白で区切らない日本語の途中でも、記号で囲むと書式を付ける",
  args: { fragment: new Doc().getXmlFragment("description") },
  play: async ({ canvas, userEvent }) => {
    const editor = await canvas.findByRole("textbox", { name: "詳細" });
    await userEvent.click(editor);
    await userEvent.keyboard("入力は**必須**で、*英字*と`数字`を使い、~~記号~~は使わない。a**b**c");
    await expect(canvas.getByText("必須").tagName).toBe("STRONG");
    await expect(canvas.getByText("英字").tagName).toBe("EM");
    await expect(canvas.getByText("数字").tagName).toBe("CODE");
    await expect(canvas.getByText("記号").tagName).toBe("S");
    await expect(editor).toHaveTextContent(
      "入力は必須で、英字と数字を使い、記号は使わない。a**b**c",
    );
  },
});
