import { use } from "react";
import { SnackbarContext } from "@/providers/SnackbarProvider/context.ts";

export const useSnackbar = () => {
  const context = use(SnackbarContext);
  if (!context) {
    throw new Error("useSnackbar は SnackbarProvider の内側で使ってください。");
  }
  return context;
};
