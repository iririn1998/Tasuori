import type { Task } from "@/schema/taskSchema.ts";
import type { Member } from "@/types/workspace.ts";
import { formatDateTime } from "../../formatDateTime.ts";
import styles from "./index.module.css";

type TaskDatesProps = {
  task: Task;
  members: Member[];
};

export const TaskDates = ({ task, members }: TaskDatesProps) => {
  const { createdAt, updatedAt, updatedBy } = task;
  const updater = members.find(({ id }) => id === updatedBy);

  return (
    <dl className={styles["task-dates"]}>
      <dt>作成日時</dt>
      <dd>{formatDateTime(createdAt)}</dd>
      <dt>更新日時</dt>
      <dd>{formatDateTime(updatedAt)}</dd>
      <dt>更新者</dt>
      <dd>{updater?.name ?? "元メンバー"}</dd>
    </dl>
  );
};
