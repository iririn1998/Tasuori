import { formatDateTime } from "../../formatDateTime.ts";
import styles from "./index.module.css";

type TaskDatesProps = {
  createdAt: string;
  updatedAt: string;
};

export const TaskDates = ({ createdAt, updatedAt }: TaskDatesProps) => {
  return (
    <dl className={styles["task-dates"]}>
      <dt>作成日時</dt>
      <dd>{formatDateTime(createdAt)}</dd>
      <dt>更新日時</dt>
      <dd>{formatDateTime(updatedAt)}</dd>
    </dl>
  );
};
