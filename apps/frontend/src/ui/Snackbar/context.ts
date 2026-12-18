import { createContext, type ReactNode } from "react";
import type { SnackbarAction, SnackbarVariant } from "./index.tsx";

export type SnackbarOptions = {
  variant: SnackbarVariant;
  message: ReactNode;
  title?: string;
  duration?: number | null;
  action?: SnackbarAction;
};

export type SnackbarShorthandOptions = Omit<SnackbarOptions, "variant" | "message">;

export type SnackbarContextValue = {
  show: (options: SnackbarOptions) => string;
  success: (message: ReactNode, options?: SnackbarShorthandOptions) => string;
  warning: (message: ReactNode, options?: SnackbarShorthandOptions) => string;
  error: (message: ReactNode, options?: SnackbarShorthandOptions) => string;
  close: (id: string) => void;
  clear: () => void;
};

export const SnackbarContext = createContext<SnackbarContextValue | null>(null);
