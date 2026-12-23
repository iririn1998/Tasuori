import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import type { SnackbarStatus } from "@/ui/Snackbar/index.tsx";
import { SnackbarProvider } from "./index.tsx";

const ShowButton = ({ status }: { status: SnackbarStatus }) => {
  const { showSnackbar } = useSnackbar();
  return (
    <button type="button" onClick={() => showSnackbar({ status, message: "メッセージ" })}>
      表示
    </button>
  );
};

let container: HTMLDivElement;
let root: Root;

const show = (status: SnackbarStatus) => {
  act(() =>
    root.render(
      <SnackbarProvider>
        <ShowButton status={status} />
      </SnackbarProvider>,
    ),
  );
  act(() => container.querySelector("button")?.click());
};

const countSnackbars = () => container.querySelectorAll('[role="status"], [role="alert"]').length;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("SnackbarProvider", () => {
  it("成功の通知は 8 秒後に閉じる", () => {
    show("success");
    act(() => {
      vi.advanceTimersByTime(7999);
    });
    expect(countSnackbars()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(countSnackbars()).toBe(0);
  });

  it.each<SnackbarStatus>(["warning", "error"])("%s の通知は自動で閉じない", (status) => {
    show(status);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(countSnackbars()).toBe(1);
  });
});
