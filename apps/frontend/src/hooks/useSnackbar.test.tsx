import { act } from "react";
import { createRoot } from "react-dom/client";
import { useSnackbar } from "./useSnackbar.ts";

const UseSnackbar = () => {
  useSnackbar();
  return null;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useSnackbar", () => {
  it("SnackbarProvider の外で使うとエラーになる", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const root = createRoot(document.createElement("div"));

    expect(() => act(() => root.render(<UseSnackbar />))).toThrow(
      "useSnackbar は SnackbarProvider の内側で使ってください。",
    );
  });
});
