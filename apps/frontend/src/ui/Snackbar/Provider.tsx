import { useEffect, useMemo, useState, type PropsWithChildren } from "react";
import {
  SnackBarContext,
  type SnackBarActions,
  type SnackBarOptions,
} from "@/hooks/useSnackBar.ts";
import { Snackbar } from "./index.tsx";
import styles from "./Provider.module.css";

type SnackBarState = SnackBarOptions & { message: string };

export const SnackBarProvider = ({ children }: PropsWithChildren) => {
  const [snackBar, setSnackBar] = useState<SnackBarState | null>(null);
  const actions = useMemo<SnackBarActions>(
    () => ({
      showSnackBar: (message, options = {}) => {
        const { status = "success", durationMs = 4000 } =
          typeof options === "number" ? { durationMs: options } : options;
        setSnackBar({ message, status, durationMs });
      },
      hideSnackBar: () => setSnackBar(null),
    }),
    [],
  );

  useEffect(() => {
    if (!snackBar) return;

    const timer = window.setTimeout(actions.hideSnackBar, snackBar.durationMs);
    return () => window.clearTimeout(timer);
  }, [snackBar, actions]);

  return (
    <SnackBarContext value={actions}>
      {children}
      {snackBar && (
        <div className={styles["snackbar-container"]}>
          <Snackbar
            status={snackBar.status}
            message={snackBar.message}
            onClose={actions.hideSnackBar}
          />
        </div>
      )}
    </SnackBarContext>
  );
};
