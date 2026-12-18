import { clsx } from "clsx";
import {
  useCallback,
  useRef,
  useState,
  type AnimationEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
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

type SnackbarPhase = "open" | "closing" | "closed";

const EXIT_FALLBACK_MS = 240;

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

  const [prevOpen, setPrevOpen] = useState(open);
  const [phase, setPhase] = useState<SnackbarPhase>(open ? "open" : "closed");

  const hasExitedRef = useRef(false);

  if (open !== prevOpen) {
    setPrevOpen(open);
    setPhase(open ? "open" : "closing");
  }

  const requestClose = () => {
    if (isOpen === undefined) {
      setUncontrolledOpen(false);
    }
    onClose?.();
  };

  const completeExit = useCallback(() => {
    if (hasExitedRef.current) {
      return;
    }
    hasExitedRef.current = true;
    setPhase("closed");
    onExited?.();
  }, [onExited]);

  const snackbarRef = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || phase !== "closing") {
        return;
      }

      hasExitedRef.current = false;
      const animationName = getComputedStyle(element).animationName;
      const noAnimation = animationName === "" || animationName === "none";
      const timer = window.setTimeout(completeExit, noAnimation ? 0 : EXIT_FALLBACK_MS);

      return () => {
        window.clearTimeout(timer);
      };
    },
    [phase, completeExit],
  );

  if (phase === "closed") {
    return null;
  }

  const handleAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || phase !== "closing") {
      return;
    }
    completeExit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      requestClose();
    }
  };

  const StatusIcon = statusIcons[variant];

  return (
    <div
      ref={snackbarRef}
      role={variant === "error" ? "alert" : "status"}
      aria-atomic="true"
      data-variant={variant}
      data-state={phase}
      className={clsx(styles.snackbar, className)}
      onAnimationEnd={handleAnimationEnd}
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
        <AriaButton aria-label="閉じる" className={styles.closeButton} onPress={requestClose}>
          <CloseIcon aria-hidden />
        </AriaButton>
      </div>
      {phase === "open" && duration !== undefined && (
        <div
          aria-hidden
          className={styles.autoCloseTimer}
          style={{ animationDuration: `${duration}ms` }}
          onAnimationEnd={requestClose}
        />
      )}
    </div>
  );
};
