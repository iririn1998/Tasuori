import {
  CircleCheckIcon,
  CircleDashedIcon,
  CircleIcon,
  CircleXIcon,
  ContrastIcon,
} from "lucide-react";
import type { TaskStatus } from "@/schema/taskSchema.ts";
import { statusLabels } from "@/utils/taskLabels.ts";
import styles from "./index.module.css";

const statusIcons = {
  backlog: CircleDashedIcon,
  todo: CircleIcon,
  in_progress: ContrastIcon,
  done: CircleCheckIcon,
  canceled: CircleXIcon,
};

type StatusIconProps = {
  status: TaskStatus;
};

export const StatusIcon = ({ status }: StatusIconProps) => {
  const Icon = statusIcons[status];

  return (
    <Icon role="img" data-status={status} className={styles["status-icon"]}>
      <title>{statusLabels[status]}</title>
    </Icon>
  );
};
