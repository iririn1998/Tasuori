import { useState, type ComponentProps } from "react";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { CodeField } from "./index.tsx";

const ControlledCodeField = (props: ComponentProps<typeof CodeField>) => {
  const [value, setValue] = useState(props.value);
  return (
    <CodeField
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange(next);
      }}
    />
  );
};

const codeOf = (canvas: StoryContext["canvas"]) =>
  canvas
    .getAllByRole<HTMLInputElement>("textbox")
    .map((input) => input.value)
    .join("");

const digit = (canvas: StoryContext["canvas"], position: number) =>
  canvas.getByRole<HTMLInputElement>("textbox", { name: `${position} 桁目` });

const moveCaret = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  { position, caret }: { position: number; caret: "start" | "end" },
) => {
  const input = digit(canvas, position);
  await userEvent.click(input);
  const offset = caret === "start" ? 0 : 1;
  input.setSelectionRange(offset, offset);
};

const meta = preview.meta({
  component: CodeField,
  args: {
    label: "確認コード",
    length: 6,
    value: "",
    onChange: fn(),
    onComplete: fn(),
    onBlur: fn(),
  },
  render: (args) => <ControlledCodeField {...args} />,
});

export const Default = meta.story({
  name: "桁数分の入力欄を、ひとまとまりの項目として表示する",
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "確認コード" })).toBeVisible();
    await expect(canvas.getAllByRole("textbox")).toHaveLength(6);
    await expect(digit(canvas, 1)).not.toHaveAttribute("aria-invalid");
  },
});

export const Filled = meta.story({
  name: "全桁が入力済みなら、Tab キーで最後の桁に止まる",
  args: { value: "123456" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(digit(canvas, 6)).toHaveFocus();
  },
});

export const Invalid = meta.story({
  name: "エラーがあれば、入力欄の説明に続けてエラーを伝える",
  args: {
    value: "123",
    isInvalid: true,
    errorMessage: "確認コードは 6 桁の数字で入力してください。",
    "aria-describedby": "code-description",
  },
  render: (args) => (
    <>
      <p id="code-description">メールに記載されたコードを入力してください。</p>
      <ControlledCodeField {...args} />
    </>
  ),
  play: async ({ canvas }) => {
    await expect(digit(canvas, 1)).toHaveAttribute("aria-invalid", "true");
    await expect(digit(canvas, 1)).toHaveAccessibleDescription(
      "メールに記載されたコードを入力してください。 確認コードは 6 桁の数字で入力してください。",
    );
  },
});

export const Typing = meta.story({
  name: "入力するたびに次の桁へ進み、最後の桁まで入力したら完了を知らせる",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 1), "12");
    await expect(codeOf(canvas)).toBe("12");
    await expect(digit(canvas, 3)).toHaveFocus();
    await userEvent.keyboard("3456");
    await expect(codeOf(canvas)).toBe("123456");
    await expect(digit(canvas, 6)).toHaveFocus();
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const IgnoresNonDigits = meta.story({
  name: "数字以外は入力しても貼り付けても無視し、全角数字は半角にする",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 1), "a１-");
    await userEvent.paste("abc");
    await expect(codeOf(canvas)).toBe("1");
    await expect(digit(canvas, 2)).toHaveFocus();
    await expect(args.onChange).toHaveBeenCalledExactlyOnceWith("1");
  },
});

export const ReplaceDigit = meta.story({
  name: "入力済みの桁に入力すると、その桁だけを置き換える",
  args: { value: "123456" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 3), "9");
    await expect(codeOf(canvas)).toBe("129456");
    await expect(digit(canvas, 4)).toHaveFocus();
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("129456");
  },
});

export const ReplaceUnselectedDigit = meta.story({
  name: "入力済みの桁の数字が選択されていなくても、入力した数字で置き換える",
  args: { value: "123456" },
  play: async (context) => {
    const { canvas, userEvent } = context;
    await moveCaret(context, { position: 3, caret: "start" });
    await userEvent.keyboard("9");
    await expect(codeOf(canvas)).toBe("129456");
    await moveCaret(context, { position: 5, caret: "end" });
    await userEvent.keyboard("8");
    await expect(codeOf(canvas)).toBe("129486");
  },
});

export const Backspace = meta.story({
  name: "Backspace で末尾から 1 桁ずつ消し、空になったら何もしない",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 1), "12");
    await userEvent.keyboard("{Backspace}");
    await expect(codeOf(canvas)).toBe("1");
    await expect(digit(canvas, 2)).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    await expect(codeOf(canvas)).toBe("");
    await expect(digit(canvas, 1)).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    await expect(args.onChange).toHaveBeenCalledTimes(4);
  },
});

export const RemoveMiddleDigit = meta.story({
  name: "途中の桁を Backspace や Delete で消すと、その桁だけを消して後ろの桁を詰める",
  args: { value: "123456" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 4));
    await userEvent.keyboard("{ArrowLeft}{Backspace}");
    await expect(codeOf(canvas)).toBe("12456");
    await expect(digit(canvas, 3)).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{Delete}");
    await expect(codeOf(canvas)).toBe("1456");
    await expect(digit(canvas, 2)).toHaveFocus();
  },
});

export const Paste = meta.story({
  name: "コードを貼り付けると、数字だけを取り出して全桁に入力する",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 1));
    await userEvent.paste("１２３-４５６");
    await expect(codeOf(canvas)).toBe("123456");
    await expect(digit(canvas, 6)).toHaveFocus();
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const PasteFullCodeReplacesAll = meta.story({
  name: "入力済みの桁に全桁のコードを貼り付けると、先頭から置き換える",
  args: { value: "987" },
  play: async (context) => {
    const { args, canvas, userEvent } = context;
    await moveCaret(context, { position: 3, caret: "end" });
    await userEvent.paste("123456");
    await expect(codeOf(canvas)).toBe("123456");
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const PastePartialCode = meta.story({
  name: "一部の桁だけを貼り付けると、続きに入力する",
  args: { value: "12" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 3));
    await userEvent.paste("34");
    await expect(codeOf(canvas)).toBe("1234");
    await expect(digit(canvas, 5)).toHaveFocus();
    await expect(args.onComplete).not.toHaveBeenCalled();
  },
});

export const PasteSameCode = meta.story({
  name: "入力済みのコードと同じコードを貼り付けても、完了を知らせない",
  args: { value: "123456" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 1));
    await userEvent.paste("123456");
    await expect(args.onChange).toHaveBeenCalledExactlyOnceWith("123456");
    await expect(args.onComplete).not.toHaveBeenCalled();
  },
});

export const PasteTooLongCode = meta.story({
  name: "残りの桁数より多く貼り付けると、あふれた分を捨てる",
  args: { value: "1234" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 5));
    await userEvent.paste("5678");
    await expect(codeOf(canvas)).toBe("123456");
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const Autofill = meta.story({
  name: "自動入力されたコードで、入力途中の内容を置き換える",
  args: { value: "987" },
  play: async ({ args, canvas }) => {
    await fireEvent.change(digit(canvas, 1), { target: { value: "123456" } });
    await expect(codeOf(canvas)).toBe("123456");
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const EnterDigitsAtOnce = meta.story({
  name: "空の桁に 2 桁分がまとめて入力されたら、両方の数字を取り込む",
  play: async ({ canvas }) => {
    await fireEvent.change(digit(canvas, 1), { target: { value: "12" } });
    await expect(codeOf(canvas)).toBe("12");
    await expect(digit(canvas, 3)).toHaveFocus();
  },
});

export const ClickEmptyDigit = meta.story({
  name: "空の桁をクリックしても、次に入力する桁にフォーカスする",
  args: { value: "12" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 5));
    await expect(digit(canvas, 3)).toHaveFocus();
  },
});

export const ArrowKeys = meta.story({
  name: "左右の矢印キーで、入力済みの桁と次に入力する桁の間を移動する",
  args: { value: "123" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 1));
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    await expect(digit(canvas, 4)).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(digit(canvas, 4)).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(digit(canvas, 3)).toHaveFocus();
  },
});

export const TabStopsOnce = meta.story({
  name: "Tab キーでは、次に入力する桁にだけ止まる",
  args: { value: "12" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(digit(canvas, 3)).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getAllByRole("textbox")).not.toContain(document.activeElement);
  },
});

export const BlurOnlyWhenLeaving = meta.story({
  name: "桁の間の移動では離れたことを知らせず、入力欄全体から離れたときだけ知らせる",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 1), "12");
    await expect(digit(canvas, 3)).toHaveFocus();
    await expect(args.onBlur).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(args.onBlur).toHaveBeenCalledOnce();
  },
});
