import { useState, type ComponentProps } from "react";
import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { ChipGroup } from "./index.tsx";

const ControlledChipGroup = ({
  items: defaultItems,
  onRemove,
  ...props
}: ComponentProps<typeof ChipGroup>) => {
  const [items, setItems] = useState(defaultItems);
  return (
    <ChipGroup
      {...props}
      items={items}
      onRemove={(id) => {
        onRemove(id);
        setItems(items.filter((item) => item.id !== id));
      }}
    />
  );
};

const meta = preview.meta({
  component: ChipGroup,
  args: {
    "aria-label": "適用中の絞り込み",
    items: [
      { id: "status", label: "状態: Todo、In Progress" },
      { id: "assignee", label: "担当者: 田中" },
      { id: "due", label: "期限: 期限切れ" },
    ],
    onRemove: fn(),
  },
  render: (args) => <ControlledChipGroup {...args} />,
});

export const Default = meta.story({
  name: "× を押した項目を外す",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "削除 担当者: 田中" }));
    await expect(args.onRemove).toHaveBeenLastCalledWith("assignee");
    await expect(canvas.getAllByRole("row")).toHaveLength(2);
  },
});

export const Keyboard = meta.story({
  name: "Delete キーで外すと、隣の項目へフォーカスを移す",
  play: async ({ args, canvas, userEvent }) => {
    await canvas.findByRole("grid", { name: "適用中の絞り込み" });
    await userEvent.tab();
    await userEvent.keyboard("{Delete}");
    await expect(args.onRemove).toHaveBeenLastCalledWith("status");
    await expect(canvas.getByRole("row", { name: "担当者: 田中" })).toHaveFocus();
  },
});
