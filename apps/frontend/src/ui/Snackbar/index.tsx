import { clsx } from "clsx";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";
import CloseIcon from "../../assets/close.svg?react";
import ErrorIcon from "../../assets/error.svg?react";
import SuccessIcon from "../../assets/success.svg?react";
import WarningIcon from "../../assets/warning.svg?react";
import styles from "./index.module.css";

export type SnackbarVariant = "success" | "warning" | "error";

const statusIcons: Record<SnackbarVariant, typeof SuccessIcon> = {
  success: SuccessIcon,
  warning: WarningIcon,
  error: ErrorIcon,
};

export type SnackbarAction = {
  label: string;
  onPress: () => void;
};

export type SnackbarProps = {
  variant: SnackbarVariant;
  children: ReactNode;
  title?: string;
  isOpen?: boolean;
  duration?: number;
  action?: SnackbarAction;
  onClose?: () => void;
  onExited?: () => void;
  className?: string;
};

const waitForAnimations = (element: Element, onFinish: () => void) => {
  let isCancelled = false;
  void Promise.allSettled(element.getAnimations().map((animation) => animation.finished)).then(
    () => {
      if (!isCancelled) {
        onFinish();
      }
    },
  );
  return () => {
    isCancelled = true;
  };
};

export const Snackbar = ({
  variant,
  children,
  title,
  isOpen,
  duration,
  action,
  onClose,
  onExited,
  className,
}: SnackbarProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(true);
  const open = isOpen ?? uncontrolledOpen;
  const [isPresent, setIsPresent] = useState(open);

  if (open && !isPresent) {
    setIsPresent(true);
  }

  if (!isPresent) {
    return null;
  }

  const close = () => {
    setUncontrolledOpen(false);
    onClose?.();
  };

  const exitRef = (element: HTMLDivElement | null) => {
    if (!element || open) {
      return;
    }
    return waitForAnimations(element, () => {
      setIsPresent(false);
      onExited?.();
    });
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  };

  const StatusIcon = statusIcons[variant];

  return (
    <div
      ref={exitRef}
      role={variant === "error" ? "alert" : "status"}
      aria-atomic="true"
      data-variant={variant}
      data-state={open ? "open" : "closing"}
      className={clsx(styles.snackbar, className)}
      onKeyDown={handleKeyDown}
    >
      <StatusIcon aria-hidden className={styles.icon} />
      <div className={styles.content}>
        {title && <p className={styles.title}>{title}</p>}
        <div className={styles.message}>{children}</div>
      </div>
      <div className={styles.actions}>
        {action && (
          <AriaButton className={styles.actionButton} onPress={action.onPress}>
            {action.label}
          </AriaButton>
        )}
        <AriaButton aria-label="閉じる" className={styles.closeButton} onPress={close}>
          <CloseIcon aria-hidden />
        </AriaButton>
      </div>
      {open && duration !== undefined && (
        <div
          aria-hidden
          className={styles.autoCloseTimer}
          style={{ animationDuration: `${duration}ms` }}
          onAnimationEnd={close}
        />
      )}
    </div>
  );
};
