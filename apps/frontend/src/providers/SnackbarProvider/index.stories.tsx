import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { Button } from "@/ui/Button/index.tsx";
import preview from "../../../.storybook/preview.tsx";
import { SnackbarProvider } from "./index.tsx";

const meta = preview.meta({
  component: SnackbarProvider,
});

const Demo = () => {
  const { showSnackbar } = useSnackbar();

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-12)" }}>
      <Button onPress={() => showSnackbar({ status: "success", message: "保存しました。" })}>
        成功を表示
      </Button>
      <Button
        onPress={() =>
          showSnackbar({
            status: "warning",
            message: "入力内容の一部が保存されていません。",
          })
        }
      >
        警告を表示
      </Button>
      <Button
        onPress={() =>
          showSnackbar({
            status: "error",
            message: "通信エラーが発生しました。",
          })
        }
      >
        エラーを表示
      </Button>
      <Button
        onPress={() =>
          showSnackbar({
            status: "success",
            message: "閉じると次の通知が出ます。",
            onClose: () => showSnackbar({ status: "warning", message: "onClose が呼ばれました。" }),
          })
        }
      >
        onClose 付きで表示
      </Button>
    </div>
  );
};

export const Default = meta.story({
  render: () => <Demo />,
});
