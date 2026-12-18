import preview from "../../../.storybook/preview.tsx";
import { Button } from "../Button/index.tsx";
import { Snackbar } from "./index.tsx";
import { SnackbarProvider } from "./SnackbarProvider.tsx";
import { useSnackbar } from "./useSnackbar.ts";

const meta = preview.meta({
  component: Snackbar,
  args: {
    variant: "success",
    children: "変更を保存しました。",
  },
});

export const Success = meta.story({
  args: {
    variant: "success",
    children: "タスクを完了として保存しました。",
  },
});

export const Warning = meta.story({
  args: {
    variant: "warning",
    children: "入力内容の一部が保存されていません。接続を確認してください。",
  },
});

export const Error = meta.story({
  args: {
    variant: "error",
    children: "通信エラーが発生しました。時間をおいて再度お試しください。",
  },
});

export const WithTitleAndAction = meta.story({
  args: {
    variant: "warning",
    title: "変更が未保存です",
    children: "このままページを移動すると変更が失われます。",
    action: {
      label: "保存する",
      onPress: () => {},
    },
  },
});

const InteractiveDemo = () => {
  const snackbar = useSnackbar();

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
      <Button
        onPress={() =>
          snackbar.success("プロフィールの更新を保存しました。", {
            title: "保存完了",
          })
        }
      >
        成功を通知
      </Button>
      <Button
        onPress={() =>
          snackbar.warning("残り容量が少なくなっています。", {
            title: "容量の警告",
          })
        }
      >
        警告を通知
      </Button>
      <Button
        onPress={() =>
          snackbar.error("サーバーとの通信に失敗しました。", {
            title: "通信エラー",
            action: {
              label: "再試行",
              onPress: () => {},
            },
          })
        }
      >
        エラーを通知
      </Button>
      <Button onPress={() => snackbar.clear()}>すべて閉じる</Button>
    </div>
  );
};

export const Interactive = meta.story({
  render: () => (
    <SnackbarProvider>
      <InteractiveDemo />
    </SnackbarProvider>
  ),
});
