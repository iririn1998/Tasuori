import { expect, waitFor } from "storybook/test";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { Button } from "@/ui/Button/index.tsx";
import preview from "../../../.storybook/preview.tsx";
import type { SnackbarOptions } from "./context.ts";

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
  args: { status: "error", message: "通信エラーが発生しました。" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "表示" }));
    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent("通信エラーが発生しました。");

    await userEvent.click(canvas.getByRole("button", { name: "閉じる" }));
    await waitFor(() => expect(canvas.queryByRole("alert")).not.toBeInTheDocument());
  },
});

export const MaxTen = meta.story({
  args: { status: "warning", message: "通知" },
  render: (args) => <ShowElevenSnackbarsButton {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "11 件表示" }));

    await waitFor(() => expect(canvas.getAllByRole("status")).toHaveLength(10));
    const statuses = canvas.getAllByRole("status");
    await expect(statuses[0]).toHaveTextContent("通知 11");
    await expect(statuses[9]).toHaveTextContent("通知 2");
    await expect(canvas.queryByText("通知 1")).not.toBeInTheDocument();
  },
});
