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
  canvas.getByRole("textbox", { name: `${position} 桁目` });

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
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "確認コード" })).toBeVisible();
    await expect(canvas.getAllByRole("textbox")).toHaveLength(6);
  },
});

export const Filled = meta.story({
  args: { value: "123456" },
});

export const Invalid = meta.story({
  args: {
    value: "123",
    isInvalid: true,
    errorMessage: "確認コードは 6 桁の数字で入力してください。",
  },
  play: async ({ canvas }) => {
    await expect(digit(canvas, 1)).toHaveAttribute("aria-invalid", "true");
    await expect(digit(canvas, 1)).toHaveAccessibleDescription(
      "確認コードは 6 桁の数字で入力してください。",
    );
  },
});

export const Typing = meta.story({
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
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 1), "a１-");
    await expect(codeOf(canvas)).toBe("1");
    await expect(digit(canvas, 2)).toHaveFocus();
    await expect(args.onChange).toHaveBeenCalledExactlyOnceWith("1");
  },
});

export const ReplaceDigit = meta.story({
  args: { value: "123456" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 3), "9");
    await expect(codeOf(canvas)).toBe("129456");
    await expect(digit(canvas, 4)).toHaveFocus();
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("129456");
  },
});

export const Backspace = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 1), "123");
    await userEvent.keyboard("{Backspace}");
    await expect(codeOf(canvas)).toBe("12");
    await expect(digit(canvas, 3)).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    await expect(codeOf(canvas)).toBe("1");
    await expect(digit(canvas, 2)).toHaveFocus();
  },
});

export const Paste = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 1));
    await userEvent.paste("１２３-４５６");
    await expect(codeOf(canvas)).toBe("123456");
    await expect(digit(canvas, 6)).toHaveFocus();
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const PasteFullCodeReplacesAll = meta.story({
  args: { value: "987" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 4));
    await userEvent.paste("123456");
    await expect(codeOf(canvas)).toBe("123456");
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const PastePartialCode = meta.story({
  args: { value: "12" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 3));
    await userEvent.paste("34");
    await expect(codeOf(canvas)).toBe("1234");
    await expect(digit(canvas, 5)).toHaveFocus();
    await expect(args.onComplete).not.toHaveBeenCalled();
  },
});

export const Autofill = meta.story({
  play: async ({ args, canvas }) => {
    await fireEvent.change(digit(canvas, 1), { target: { value: "123456" } });
    await expect(codeOf(canvas)).toBe("123456");
    await expect(args.onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  },
});

export const ClickEmptyDigit = meta.story({
  args: { value: "12" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(digit(canvas, 5));
    await expect(digit(canvas, 3)).toHaveFocus();
  },
});

export const ArrowKeys = meta.story({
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
  args: { value: "12" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(digit(canvas, 3)).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getAllByRole("textbox")).not.toContain(document.activeElement);
  },
});

export const BlurOnlyWhenLeaving = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(digit(canvas, 1), "12");
    await expect(digit(canvas, 3)).toHaveFocus();
    await expect(args.onBlur).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(args.onBlur).toHaveBeenCalledOnce();
  },
});
