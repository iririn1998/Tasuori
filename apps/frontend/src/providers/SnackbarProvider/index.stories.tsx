import { useState } from "react";
import { expect, waitFor } from "storybook/test";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { Button } from "@/ui/Button/index.tsx";
import preview from "../../../.storybook/preview.tsx";
import type { SnackbarOptions } from "./context.ts";
import { SnackbarProvider } from "./index.tsx";

const ShowSnackbarButton = (options: SnackbarOptions) => {
  const { showSnackbar } = useSnackbar();
  return <Button onPress={() => showSnackbar(options)}>表示</Button>;
};

const ShowElevenSnackbarsButton = (options: SnackbarOptions) => {
  const { showSnackbar } = useSnackbar();
  return (
    <Button
      onPress={() => {
        for (let i = 1; i <= 11; i++) {
          showSnackbar({ ...options, message: `${options.message} ${i}` });
        }
      }}
    >
      11 件表示
    </Button>
  );
};

const ShowAndNavigateButtons = (options: SnackbarOptions) => {
  const [path, setPath] = useState("/login");
  return (
    <SnackbarProvider resetKey={path}>
      <ShowSnackbarButton {...options} />
      <Button onPress={() => setPath("/")}>移動</Button>
    </SnackbarProvider>
  );
};

const meta = preview.meta({
  component: ShowSnackbarButton,
  parameters: { layout: "centered" },
});

export const Success = meta.story({
  args: { status: "success", message: "タスクを保存しました。" },
});

export const Warning = meta.story({
  args: { status: "warning", message: "入力内容の一部が保存されていません。" },
});

export const Error = meta.story({
  args: { status: "error", message: "通信エラーが発生しました。" },
});

export const CloseByButton = meta.story({
  name: "閉じるボタンを押すと、その通知だけを閉じる",
  args: { status: "error", message: "通知" },
  render: (args) => <ShowElevenSnackbarsButton {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "11 件表示" }));
    const closeButtons = await canvas.findAllByRole("button", { name: "閉じる" });
    await userEvent.click(closeButtons[1]);

    await waitFor(() => expect(canvas.queryByText("通知 10")).not.toBeInTheDocument());
    await expect(canvas.getAllByRole("alert")).toHaveLength(9);
  },
});

export const MaxTen = meta.story({
  name: "新しい通知を上に並べ、10 件を超えたら古いものから消す",
  args: { status: "warning", message: "通知" },
  render: (args) => <ShowElevenSnackbarsButton {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "11 件表示" }));

    await waitFor(() => expect(canvas.getAllByRole("status")).toHaveLength(10));
    const statuses = canvas.getAllByRole("status");
    await expect(statuses[0]).toHaveTextContent("通知 11");
    await expect(statuses[9]).toHaveTextContent("通知 2");
  },
});

export const CloseOnNavigate = meta.story({
  name: "別の画面へ移動すると、表示中の通知を閉じ、移動後の通知は表示する",
  args: { status: "error", message: "通信エラーが発生しました。" },
  render: (args) => <ShowAndNavigateButtons {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "表示" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("通信エラーが発生しました。");

    await userEvent.click(canvas.getByRole("button", { name: "移動" }));
    await waitFor(() => expect(canvas.queryByRole("alert")).not.toBeInTheDocument());

    await userEvent.click(canvas.getByRole("button", { name: "表示" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("通信エラーが発生しました。");
  },
});
