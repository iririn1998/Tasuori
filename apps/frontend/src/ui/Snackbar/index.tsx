import { CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { IconButton } from "@/ui/IconButton/index.tsx";
import styles from "./index.module.css";

const statusIcons = {
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  error: CircleAlertIcon,
};

export type SnackbarStatus = keyof typeof statusIcons;

type SnackbarProps = {
  status: SnackbarStatus;
  message: string;
  onClose: () => void;
};

export const Snackbar = ({ status, message, onClose }: SnackbarProps) => {
  const StatusIcon = statusIcons[status];

  return (
    <div
      role={status === "error" ? "alert" : "status"}
      data-status={status}
      className={styles["ui-snackbar"]}
    >
      <StatusIcon aria-hidden className={styles.icon} />
      <p className={styles.message}>{message}</p>
      <div className={styles.close}>
        <IconButton
          icon={XIcon}
          aria-label="閉じる"
          variant="tertiary"
          size="small"
          onPress={onClose}
        />
      </div>
    </div>
  );
};
