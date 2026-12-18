import { IconButton } from "@/ui/IconButton/index.tsx";
import CloseIcon from "../../assets/close.svg?react";
import ErrorIcon from "../../assets/error.svg?react";
import SuccessIcon from "../../assets/success.svg?react";
import WarningIcon from "../../assets/warning.svg?react";
import styles from "./index.module.css";

const statusIcons = {
  success: SuccessIcon,
  warning: WarningIcon,
  error: ErrorIcon,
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
      className={styles.snackbar}
    >
      <StatusIcon aria-hidden className={styles.icon} />
      <p className={styles.message}>{message}</p>
      <div className={styles.closeButton}>
        <IconButton
          icon={CloseIcon}
          aria-label="閉じる"
          variant="tertiary"
          size="small"
          onPress={onClose}
        />
      </div>
    </div>
  );
};
