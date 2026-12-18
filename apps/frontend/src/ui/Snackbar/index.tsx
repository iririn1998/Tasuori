import { clsx } from "clsx";
import {
  useCallback,
  useRef,
  useState,
  type AnimationEvent,
  type FocusEvent,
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
  duration?: number | null;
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
  duration = null,
  action,
  onClose,
  onExited,
  className,
}: SnackbarProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(true);
  const open = isOpen ?? uncontrolledOpen;

  const [prevOpen, setPrevOpen] = useState(open);
  const [phase, setPhase] = useState<SnackbarPhase>(open ? "open" : "closed");
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedWithin, setIsFocusedWithin] = useState(false);

  const remainingRef = useRef(duration ?? 0);
  const lastPhaseRef = useRef<SnackbarPhase | null>(null);
  const lastDurationRef = useRef<number | null>(duration);
  const hasExitedRef = useRef(false);

  if (open !== prevOpen) {
    setPrevOpen(open);
    setPhase(open ? "open" : "closing");
  }

  const requestClose = useCallback(() => {
    if (isOpen === undefined) {
      setUncontrolledOpen(false);
    }
    onClose?.();
  }, [isOpen, onClose]);

  const completeExit = useCallback(() => {
    if (hasExitedRef.current) {
      return;
    }
    hasExitedRef.current = true;
    setPhase("closed");
    onExited?.();
  }, [onExited]);

  const isPaused = isHovered || isFocusedWithin;

  const snackbarRef = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) {
        return;
      }

      if (lastPhaseRef.current !== phase || lastDurationRef.current !== duration) {
        lastPhaseRef.current = phase;
        lastDurationRef.current = duration;
        remainingRef.current = duration ?? 0;
      }

      if (phase === "closing") {
        hasExitedRef.current = false;
        const animationName = getComputedStyle(element).animationName;
        const noAnimation = animationName === "" || animationName === "none";
        const timer = window.setTimeout(completeExit, noAnimation ? 0 : EXIT_FALLBACK_MS);

        return () => {
          window.clearTimeout(timer);
        };
      }

      if (phase === "open" && duration !== null && duration > 0 && !isPaused) {
        const remaining = remainingRef.current;
        if (remaining <= 0) {
          return;
        }
        const startedAt = Date.now();
        const timer = window.setTimeout(() => {
          remainingRef.current = 0;
          requestClose();
        }, remaining);

        return () => {
          window.clearTimeout(timer);
          remainingRef.current = Math.max(0, remaining - (Date.now() - startedAt));
        };
      }
    },
    [phase, duration, isPaused, requestClose, completeExit],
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

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsFocusedWithin(false);
    }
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
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocusedWithin(true)}
      onBlur={handleBlur}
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
    </div>
  );
};
