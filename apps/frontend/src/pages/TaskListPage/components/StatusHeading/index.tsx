import type { TaskStatus } from "@/schema/taskSchema.ts";
import { statusLabels } from "@/utils/taskLabels.ts";
import { StatusIcon } from "../StatusIcon/index.tsx";
import styles from "./index.module.css";

type StatusHeadingProps = {
  status: TaskStatus;
  count: number;
};

export const StatusHeading = ({ status, count }: StatusHeadingProps) => {
  return (
    <span className={styles["status-heading"]}>
      <span aria-hidden>
        <StatusIcon status={status} />
      </span>
      {statusLabels[status]}
      <span className={styles.count}>{count}件</span>
    </span>
  );
};
