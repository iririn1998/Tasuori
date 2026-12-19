import { createContext, useContext, type ComponentProps } from "react";
import type { Snackbar } from "@/ui/Snackbar/index.tsx";

export type SnackbarProps = Omit<ComponentProps<typeof Snackbar>, "onClose"> & {
  onClose?: () => void;
};

export type SnackbarActions = {
  showSnackbar: (props: SnackbarProps) => void;
};

export const SnackbarContext = createContext<SnackbarActions | null>(null);

export const useSnackbar = () => {
  const actions = useContext(SnackbarContext);
  if (!actions) {
    throw new Error("useSnackbar は SnackbarProvider の内側で使用してください");
  }
  return actions;
};
