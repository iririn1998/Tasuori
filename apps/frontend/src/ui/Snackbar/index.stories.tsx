import { useState } from "react";
import preview from "../../../.storybook/preview.tsx";
import { Button } from "../Button/index.tsx";
import { Snackbar, type SnackbarVariant } from "./index.tsx";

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
  const [variant, setVariant] = useState<SnackbarVariant>("success");
  const [isOpen, setIsOpen] = useState(true);

  const show = (nextVariant: SnackbarVariant) => {
    setVariant(nextVariant);
    setIsOpen(true);
  };

  const messages: Record<SnackbarVariant, string> = {
    success: "変更を保存しました。",
    warning: "残り容量が少なくなっています。",
    error: "サーバーとの通信に失敗しました。",
  };

  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: "16px", alignItems: "flex-start" }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
        <Button onPress={() => show("success")}>成功を表示</Button>
        <Button onPress={() => show("warning")}>警告を表示</Button>
        <Button onPress={() => show("error")}>エラーを表示</Button>
        <Button onPress={() => setIsOpen(false)}>閉じる</Button>
      </div>
      <Snackbar variant={variant} isOpen={isOpen} duration={5000} onClose={() => setIsOpen(false)}>
        {messages[variant]}
      </Snackbar>
    </div>
  );
};

export const Interactive = meta.story({
  render: () => <InteractiveDemo />,
});
