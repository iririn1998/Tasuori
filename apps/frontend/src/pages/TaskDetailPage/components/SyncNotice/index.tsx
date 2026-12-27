import { CloudAlertIcon, CloudOffIcon, CloudUploadIcon } from "lucide-react";
import type { TaskSyncStatus } from "@/types/workspace.ts";
import styles from "./index.module.css";

const notices = {
  failed: {
    icon: CloudAlertIcon,
    message:
      "このタスクへの変更を、サーバーのエラーで保存できずにいます。サイドバーから、もう一度試すか破棄できます。",
  },
  unsent: {
    icon: CloudUploadIcon,
    message: "このタスクへの変更は、まだサーバーに保存されていません。",
  },
  "read-only": {
    icon: CloudOffIcon,
    message: "このチームを別のタブでも開いているため、このタブでは通信が戻るまで編集できません。",
  },
};

const getNotice = (taskId: string, syncStatus: TaskSyncStatus) => {
  if (syncStatus.failedTaskId === taskId) {
    return "failed";
  }
  if (syncStatus.isReadOnly) {
    return "read-only";
  }
  return syncStatus.unsentTaskIds.includes(taskId) ? "unsent" : null;
};

type SyncNoticeProps = {
  taskId: string;
  syncStatus: TaskSyncStatus;
};

export const SyncNotice = ({ taskId, syncStatus }: SyncNoticeProps) => {
  const notice = getNotice(taskId, syncStatus);

  if (!notice) {
    return null;
  }

  const { icon: NoticeIcon, message } = notices[notice];
  return (
    <p data-notice={notice} className={styles["sync-notice"]}>
      <NoticeIcon aria-hidden className={styles.icon} />
      {message}
    </p>
  );
};
