import { ViewTransition, startTransition, useState, type ReactNode } from "react";
import { Snackbar } from "@/ui/Snackbar/index.tsx";
import { SnackbarContext, type SnackbarOptions } from "./context.ts";
import styles from "./index.module.css";

const MAX_SNACKBARS = 10;
const SUCCESS_DURATION_MS = 8000;

type SnackbarItem = SnackbarOptions & { id: string };

type SnackbarProviderProps = {
  children: ReactNode;
  resetKey?: string;
};

export const SnackbarProvider = ({ children, resetKey }: SnackbarProviderProps) => {
  const [snackbars, setSnackbars] = useState<SnackbarItem[]>([]);
  const [prevResetKey, setPrevResetKey] = useState(resetKey);

  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    setSnackbars([]);
  }

  const closeSnackbar = (id: string) => {
    startTransition(() => {
      setSnackbars((prev) => prev.filter((snackbar) => snackbar.id !== id));
    });
  };

  const showSnackbar = (options: SnackbarOptions) => {
    const id = crypto.randomUUID();
    startTransition(() => {
      setSnackbars((prev) => [{ ...options, id }, ...prev].slice(0, MAX_SNACKBARS));
    });
    if (options.status === "success") {
      setTimeout(() => closeSnackbar(id), SUCCESS_DURATION_MS);
    }
  };

  return (
    <SnackbarContext value={{ showSnackbar }}>
      {children}
      <div className={styles["snackbar-provider"]}>
        {snackbars.map(({ id, status, message }) => (
          <ViewTransition
            key={id}
            enter={styles["snackbar-enter"]}
            exit={styles["snackbar-exit"]}
            update={styles["snackbar-move"]}
          >
            <div className={styles.item}>
              <Snackbar status={status} message={message} onClose={() => closeSnackbar(id)} />
            </div>
          </ViewTransition>
        ))}
      </div>
    </SnackbarContext>
  );
};
