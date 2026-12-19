import type { ComponentProps } from "react";
import { fn } from "storybook/test";
import { useSnackBar } from "@/hooks/useSnackBar.ts";
import { Button } from "@/ui/Button/index.tsx";
import preview from "../../../.storybook/preview.tsx";
import { Snackbar } from "./index.tsx";

const meta = preview.meta({
  component: Snackbar,
  args: { onClose: fn() },
});

export const Success = meta.story({
  args: { status: "success", message: "タスクを完了として保存しました。" },
});

export const Warning = meta.story({
  args: {
    status: "warning",
    message: "入力内容の一部が保存されていません。接続を確認してください。",
  },
});

export const Error = meta.story({
  args: { status: "error", message: "通信エラーが発生しました。時間をおいて再度お試しください。" },
});

const SnackbarTrigger = ({ status, message }: ComponentProps<typeof Snackbar>) => {
  const { showSnackBar } = useSnackBar();
  return <Button onPress={() => showSnackBar(message, { status })}>Snackbar を表示</Button>;
};

export const WithHook = meta.story({
  args: { status: "success", message: "タスクを保存しました。" },
  render: (args) => <SnackbarTrigger {...args} />,
});
