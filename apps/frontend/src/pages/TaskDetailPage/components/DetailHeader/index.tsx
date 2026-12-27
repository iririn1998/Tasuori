import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, Trash2Icon } from "lucide-react";
import { ConfirmDialog } from "@/ui/ConfirmDialog/index.tsx";
import { IconButton } from "@/ui/IconButton/index.tsx";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { useTaskListLink } from "../../hooks/useTaskListLink.ts";
import styles from "./index.module.css";

type DetailHeaderProps = {
  workspaceId: string;
  workspaceName: string;
  displayId: string;
  title: string;
  isDisabled: boolean;
  onDelete: () => void;
};

export const DetailHeader = ({
  workspaceId,
  workspaceName,
  displayId,
  title,
  isDisabled,
  onDelete,
}: DetailHeaderProps) => {
  const taskListLink = useTaskListLink(workspaceId);
  const navigate = useNavigate();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <div className={styles["detail-header"]}>
      <TextLink {...taskListLink}>
        <span className={styles["back-label"]}>
          <ArrowLeftIcon aria-hidden className={styles.icon} />
          一覧に戻る
        </span>
      </TextLink>
      <div className={styles.location}>
        <span>{workspaceName}</span>
        <span aria-hidden>/</span>
        <span>{displayId}</span>
        <IconButton
          icon={Trash2Icon}
          aria-label="タスクを削除"
          variant="tertiary"
          size="small"
          isDisabled={isDisabled}
          onPress={() => setIsConfirming(true)}
        />
      </div>
      <ConfirmDialog
        title={`「${title}」を削除しますか？`}
        confirmLabel="削除する"
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        onConfirm={() => {
          onDelete();
          void navigate(taskListLink);
        }}
      >
        削除するのはこのタスクだけです。子タスクは削除されず、一覧の最上位に残ります。
      </ConfirmDialog>
    </div>
  );
};
