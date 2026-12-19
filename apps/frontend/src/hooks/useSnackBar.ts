import { createContext, useContext } from "react";
import type { SnackbarStatus } from "@/ui/Snackbar/index.tsx";

export type SnackBarOptions = {
  status: SnackbarStatus;
  durationMs: number;
};

export type SnackBarActions = {
  /** 表示中の通知を置き換える。第2引数に数値を渡すと表示時間（ミリ秒）を指定できる。 */
  showSnackBar: (message: string, options?: number | Partial<SnackBarOptions>) => void;
  hideSnackBar: () => void;
};

export const SnackBarContext = createContext<SnackBarActions | null>(null);

export const useSnackBar = () => {
  const actions = useContext(SnackBarContext);
  if (!actions) {
    throw new Error("useSnackBar は SnackBarProvider の内側で使用してください");
  }
  return actions;
};
