import { PlusIcon } from "lucide-react";
import { expect, fn, screen, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { Menu } from "./index.tsx";

const handleSelect = fn();
const handleCreate = fn();
const handleOpenChange = fn();

const meta = preview.meta({
  component: Menu,
  args: {
    trigger: <Menu.Trigger>制作チーム</Menu.Trigger>,
    onOpenChange: handleOpenChange,
    children: [
      <Menu.Section
        key="teams"
        selectionMode="single"
        selectedKeys={["design"]}
        aria-label="チーム"
      >
        <Menu.Item id="design" onAction={() => handleSelect("design")}>
          制作チーム
        </Menu.Item>
        <Menu.Item id="planning" onAction={() => handleSelect("planning")}>
          企画チーム
        </Menu.Item>
      </Menu.Section>,
      <Menu.Separator key="separator" />,
      <Menu.Item key="create" icon={PlusIcon} onAction={handleCreate}>
        チームを作成
      </Menu.Item>,
    ],
  },
  beforeEach: () => {
    handleSelect.mockClear();
    handleCreate.mockClear();
    handleOpenChange.mockClear();
  },
});

export const Default = meta.story({
  name: "開くと項目を並べ、選んでいる項目に印を付ける",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "制作チーム" }));
    // メニューの名前は、開いたボタンの表示になる
    await expect(await screen.findByRole("menu", { name: "制作チーム" })).toBeVisible();
    await expect(screen.getByRole("menuitemradio", { name: "制作チーム" })).toBeChecked();
    await expect(screen.getByRole("menuitemradio", { name: "企画チーム" })).not.toBeChecked();
    await expect(screen.getByRole("menuitem", { name: "チームを作成" })).toBeVisible();
  },
});

export const Action = meta.story({
  name: "項目を押すと、その項目の処理を呼んで閉じる",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "制作チーム" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "企画チーム" }));
    await expect(handleSelect).toHaveBeenCalledExactlyOnceWith("planning");
    await expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  },
});

export const Keyboard = meta.story({
  name: "キーボードで開いて項目を選べる",
  play: async ({ canvas, userEvent }) => {
    (await canvas.findByRole("button", { name: "制作チーム" })).focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(await screen.findByRole("menuitem", { name: "チームを作成" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(handleCreate).toHaveBeenCalledOnce();
    // フォーカスは、閉じた後の次の描画でボタンに戻る
    await waitFor(() => expect(canvas.getByRole("button", { name: "制作チーム" })).toHaveFocus());
  },
});

export const OpenChange = meta.story({
  name: "開いたときと閉じたときに、呼び出し側へ伝える",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "制作チーム" }));
    await expect(handleOpenChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard("{Escape}");
    await expect(handleOpenChange).toHaveBeenLastCalledWith(false);
  },
});
