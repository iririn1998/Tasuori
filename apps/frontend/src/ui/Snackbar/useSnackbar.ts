import { useContext } from "react";
import {
  SnackbarContext,
  type SnackbarContextValue,
  type SnackbarOptions,
  type SnackbarShorthandOptions,
} from "./context.ts";

export type { SnackbarContextValue, SnackbarOptions, SnackbarShorthandOptions };

export const useSnackbar = (): SnackbarContextValue => {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error("useSnackbar must be used within a SnackbarProvider");
  }
  return context;
};
