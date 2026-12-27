import { ClockAlertIcon, CloudAlertIcon, CloudUploadIcon } from "lucide-react";
import type { Member, TaskSyncStatus } from "@/types/workspace.ts";
import { Table } from "@/ui/Table/index.tsx";
import { formatDisplayId } from "@/utils/formatDisplayId.ts";
import type { TaskNode } from "../../buildTaskTree.ts";
import { PriorityIcon } from "../PriorityIcon/index.tsx";
import { StatusIcon } from "../StatusIcon/index.tsx";
import styles from "./index.module.css";

type TaskRowProps = {
  node: TaskNode;
  idPrefix: string;
  members: Member[];
  today: string;
  syncStatus: TaskSyncStatus;
};

const formatDueDate = (dueDate: string) => dueDate.split("-").slice(1).map(Number).join("/");

export const TaskRow = ({ node, ...props }: TaskRowProps) => {
  const { idPrefix, members, today, syncStatus } = props;
  const { id, displayId, title, status, priority, assigneeId, dueDate, estimate } = node.task;
  const assignee = members.find((member) => member.id === assigneeId);
  const isFailed = syncStatus.failedTaskId === id;

  return (
    <Table.Row id={id}>
      <Table.Cell>
        <StatusIcon status={status} />
      </Table.Cell>
      <Table.Cell>{formatDisplayId(displayId, idPrefix)}</Table.Cell>
      <Table.Cell>
        <span className={styles["title-cell"]}>
          <span className={styles["task-title"]}>{title}</span>
          {isFailed && (
            <CloudAlertIcon role="img" data-sync="failed" className={styles["sync-icon"]}>
              <title>保存失敗</title>
            </CloudAlertIcon>
          )}
          {!isFailed && syncStatus.unsentTaskIds.includes(id) && (
            <CloudUploadIcon role="img" data-sync="unsent" className={styles["sync-icon"]}>
              <title>未送信</title>
            </CloudUploadIcon>
          )}
        </span>
      </Table.Cell>
      <Table.Cell>
        <PriorityIcon priority={priority} />
      </Table.Cell>
      <Table.Cell>
        {assignee && (
          <img
            src={assignee.imageUrl}
            alt={assignee.name}
            title={assignee.name}
            className={styles["assignee-avatar"]}
          />
        )}
      </Table.Cell>
      <Table.Cell>
        {dueDate && (
          <span data-overdue={dueDate < today || undefined} className={styles["due-date"]}>
            <time dateTime={dueDate}>{formatDueDate(dueDate)}</time>
            {dueDate < today && (
              <ClockAlertIcon role="img" className={styles.icon}>
                <title>期限切れ</title>
              </ClockAlertIcon>
            )}
          </span>
        )}
      </Table.Cell>
      <Table.Cell>{estimate !== null && `${estimate}人日`}</Table.Cell>
      {node.children.map((child) => (
        <TaskRow key={child.task.id} node={child} {...props} />
      ))}
    </Table.Row>
  );
};
