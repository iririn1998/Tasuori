import { useCallback, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Snackbar, type SnackbarVariant } from "./index.tsx";
import {
  SnackbarContext,
  type SnackbarContextValue,
  type SnackbarOptions,
  type SnackbarShorthandOptions,
} from "./context.ts";
import styles from "./index.module.css";

type SnackbarItem = SnackbarOptions & {
  id: string;
  isOpen: boolean;
};

type SnackbarProviderProps = {
  children: ReactNode;
  maxVisible?: number;
};

const defaultDuration = (variant: SnackbarVariant): number | null => {
  return variant === "error" ? null : 5000;
};

export const SnackbarProvider = ({ children, maxVisible = 5 }: SnackbarProviderProps) => {
  const [items, setItems] = useState<SnackbarItem[]>([]);
  const idPrefix = useId();
  const nextIdRef = useRef(0);

  const show = useCallback(
    (options: SnackbarOptions) => {
      nextIdRef.current += 1;
      const id = `${idPrefix}-${nextIdRef.current}`;
      const duration =
        options.duration !== undefined ? options.duration : defaultDuration(options.variant);

      setItems((prev) => {
        const next: SnackbarItem[] = [...prev, { ...options, duration, id, isOpen: true }];
        let openCount = 0;
        for (let i = next.length - 1; i >= 0; i -= 1) {
          if (next[i].isOpen) {
            openCount += 1;
            if (openCount > maxVisible) {
              next[i] = { ...next[i], isOpen: false };
            }
          }
        }
        return next;
      });

      return id;
    },
    [idPrefix, maxVisible],
  );

  const close = useCallback((id: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, isOpen: false } : item)));
  }, []);

  const clear = useCallback(() => {
    setItems((prev) => prev.map((item) => ({ ...item, isOpen: false })));
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const value = useMemo<SnackbarContextValue>(
    () => ({
      show,
      success: (message: ReactNode, options?: SnackbarShorthandOptions) =>
        show({ ...options, variant: "success", message }),
      warning: (message: ReactNode, options?: SnackbarShorthandOptions) =>
        show({ ...options, variant: "warning", message }),
      error: (message: ReactNode, options?: SnackbarShorthandOptions) =>
        show({ ...options, variant: "error", message }),
      close,
      clear,
    }),
    [show, close, clear],
  );

  const region =
    items.length > 0 ? (
      <div role="region" aria-label="通知" className={styles.region}>
        {items.map((item) => (
          <Snackbar
            key={item.id}
            variant={item.variant}
            title={item.title}
            isOpen={item.isOpen}
            duration={item.duration}
            action={item.action}
            onClose={() => close(item.id)}
            onExited={() => remove(item.id)}
          >
            {item.message}
          </Snackbar>
        ))}
      </div>
    ) : null;

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      {typeof document !== "undefined" && region ? createPortal(region, document.body) : null}
    </SnackbarContext.Provider>
  );
};
