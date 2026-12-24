import { useState, type ComponentProps } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { DatePicker } from "./index.tsx";

const ControlledDatePicker = ({
  value: defaultValue,
  onChange,
  ...props
}: ComponentProps<typeof DatePicker>) => {
  const [value, setValue] = useState(defaultValue);
  return (
    <DatePicker
      {...props}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
};

const meta = preview.meta({
  component: DatePicker,
  args: { label: "期限", value: "2026-12-20", onChange: fn() },
  render: (args) => <ControlledDatePicker {...args} />,
});

export const Default = meta.story({
  name: "カレンダーから日付を選ぶと、カレンダーを閉じて年を含む日付を表示する",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "2026/12/20 期限" }));
    await expect(await screen.findByRole("heading", { name: "2026年12月" })).toBeVisible();
    await userEvent.click(screen.getAllByRole("button", { name: "次へ" })[0]);
    await userEvent.click(screen.getByRole("button", { name: /2027年1月5日/ }));
    await expect(args.onChange).toHaveBeenLastCalledWith("2027-01-05");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(canvas.getByRole("button", { name: "2027/01/05 期限" })).toBeVisible();
  },
});

export const Warning = meta.story({
  args: { warning: "期限切れ" },
});

export const Clear = meta.story({
  name: "設定した日付を未設定に戻す",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "2026/12/20 期限" }));
    await userEvent.click(await screen.findByRole("button", { name: "未設定に戻す" }));
    await expect(args.onChange).toHaveBeenLastCalledWith(null);
    await expect(await canvas.findByRole("button", { name: "未設定 期限" })).toBeVisible();
  },
});

export const Unset = meta.story({
  name: "未設定なら、未設定に戻すボタンを出さない",
  args: { value: null },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "未設定 期限" }));
    await expect(await screen.findByRole("dialog", { name: "期限" })).toBeVisible();
    await expect(screen.queryByRole("button", { name: "未設定に戻す" })).not.toBeInTheDocument();
  },
});
