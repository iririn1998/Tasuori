import { createContext } from "react";
import type { SnackbarStatus } from "@/ui/Snackbar/index.tsx";

export type SnackbarOptions = {
  status: SnackbarStatus;
  message: string;
};

type SnackbarContextValue = {
  showSnackbar: (options: SnackbarOptions) => void;
};

export const SnackbarContext = createContext<SnackbarContextValue | null>(null);
