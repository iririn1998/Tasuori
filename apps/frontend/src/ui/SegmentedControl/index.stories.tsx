import { useState, type ComponentProps } from "react";
import { ListIcon, ListTreeIcon } from "lucide-react";
import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { SegmentedControl } from "./index.tsx";

const ControlledSegmentedControl = ({
  value: defaultValue,
  onChange,
  ...props
}: ComponentProps<typeof SegmentedControl>) => {
  const [value, setValue] = useState(defaultValue);
  return (
    <SegmentedControl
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
  component: SegmentedControl,
  args: {
    "aria-label": "階層の表示",
    items: [
      { id: "tree", label: "ツリー", icon: ListTreeIcon },
      { id: "flat", label: "フラット", icon: ListIcon },
    ],
    value: "tree",
    onChange: fn(),
  },
  render: (args) => <ControlledSegmentedControl {...args} />,
});

export const Default = meta.story({
  name: "押した選択肢に切り替え、選択中のものをもう一度押しても選択を外さない",
  play: async ({ args, canvas, userEvent }) => {
    const flat = await canvas.findByRole("radio", { name: "フラット" });
    await expect(canvas.getByRole("radio", { name: "ツリー" })).toBeChecked();

    await userEvent.click(flat);
    await expect(args.onChange).toHaveBeenLastCalledWith("flat");
    await expect(flat).toBeChecked();

    await userEvent.click(flat);
    await expect(flat).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith("flat");
  },
});
