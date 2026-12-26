import { TextLink } from "@/ui/TextLink/index.tsx";
import { useTaskListLink } from "../../hooks/useTaskListLink.ts";
import styles from "./index.module.css";

export const TaskMissing = ({ workspaceId }: { workspaceId: string }) => {
  return (
    <div className={styles["task-missing"]}>
      <h1 className={styles.heading}>タスクが見つかりません</h1>
      <p>削除されたか、URL が間違っている可能性があります。</p>
      <TextLink {...useTaskListLink(workspaceId)}>一覧に戻る</TextLink>
    </div>
  );
};
