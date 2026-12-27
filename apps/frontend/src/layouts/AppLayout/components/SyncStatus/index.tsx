import { useState } from "react";
import { CloudAlertIcon, CloudCheckIcon, CloudOffIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/ui/Button/index.tsx";
import { ConfirmDialog } from "@/ui/ConfirmDialog/index.tsx";
import { useSyncStatus } from "../../hooks/useSyncStatus.ts";
import styles from "./index.module.css";

const states = {
  synced: { icon: CloudCheckIcon, label: "同期済み" },
  syncing: { icon: RefreshCwIcon, label: "同期中" },
  offline: { icon: CloudOffIcon, label: "オフライン" },
  failed: { icon: CloudAlertIcon, label: "保存失敗" },
};

export const SyncStatus = ({ workspaceId }: { workspaceId: string }) => {
  const { state, unsentCount, failedTitle, isReadOnly, retry, discard } =
    useSyncStatus(workspaceId);
  const [isConfirming, setIsConfirming] = useState(false);
  const { icon: StateIcon, label } = states[state];

  return (
    <section aria-label="同期の状態" data-state={state} className={styles["sync-status"]}>
      <p className={styles.state}>
        <StateIcon aria-hidden className={styles.icon} />
        {label}
        {state === "offline" && unsentCount > 0 && `（未送信 ${unsentCount} 件）`}
      </p>
      {isReadOnly && (
        <p className={styles.description}>
          このチームを別のタブでも開いているため、このタブでは通信が戻るまで編集できません。
        </p>
      )}
      {state === "failed" && (
        <>
          <p className={styles.description}>
            「{failedTitle}」への変更を、サーバーのエラーで保存できずにいます。
          </p>
          <div className={styles.actions}>
            <Button variant="secondary" onPress={retry}>
              もう一度試す
            </Button>
            <Button variant="tertiary" onPress={() => setIsConfirming(true)}>
              この変更を破棄
            </Button>
          </div>
          <ConfirmDialog
            title={`「${failedTitle}」への変更を破棄しますか？`}
            confirmLabel="破棄する"
            isOpen={isConfirming}
            onOpenChange={setIsConfirming}
            onConfirm={() => {
              discard();
              setIsConfirming(false);
            }}
          >
            保存できずにいる変更を取り消し、サーバーに保存されている内容に戻します。
          </ConfirmDialog>
        </>
      )}
    </section>
  );
};
