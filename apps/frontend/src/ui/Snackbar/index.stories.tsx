import { fn } from "storybook/test";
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
