import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  MinusIcon,
  TriangleAlertIcon,
} from "lucide-react";
import type { TaskPriority } from "@/schema/taskSchema.ts";
import { priorityLabels } from "@/utils/taskLabels.ts";
import styles from "./index.module.css";

const priorityIcons = {
  urgent: TriangleAlertIcon,
  high: ArrowUpIcon,
  medium: ArrowRightIcon,
  low: ArrowDownIcon,
  none: MinusIcon,
};

type PriorityIconProps = {
  priority: TaskPriority;
};

export const PriorityIcon = ({ priority }: PriorityIconProps) => {
  const Icon = priorityIcons[priority];

  return (
    <Icon role="img" data-priority={priority} className={styles["priority-icon"]}>
      <title>{priorityLabels[priority]}</title>
    </Icon>
  );
};
