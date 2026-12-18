import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Snackbar } from "./index.tsx";
import { SnackbarProvider } from "./SnackbarProvider.tsx";
import { useSnackbar } from "./useSnackbar.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = async (ui: React.ReactNode) => {
  await act(async () => {
    root.render(ui);
  });
};

describe("Snackbar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it("variant ごとに適切な role と表示内容を描画する", async () => {
    await render(
      <>
        <Snackbar variant="success" title="完了">
          保存しました。
        </Snackbar>
        <Snackbar variant="warning">注意が必要です。</Snackbar>
        <Snackbar variant="error">失敗しました。</Snackbar>
      </>,
    );

    const statuses = container.querySelectorAll('[role="status"]');
    expect(statuses).toHaveLength(2);
    expect(statuses[0].getAttribute("data-variant")).toBe("success");
    expect(statuses[0].textContent).toContain("完了");
    expect(statuses[0].textContent).toContain("保存しました。");
    expect(statuses[1].getAttribute("data-variant")).toBe("warning");

    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.getAttribute("data-variant")).toBe("error");
    expect(alert?.textContent).toContain("失敗しました。");
  });

  it("isOpen が false になると closing 状態を経由してアンマウントされる", async () => {
    const onExited = vi.fn();
    await render(
      <Snackbar variant="success" isOpen={true} onExited={onExited}>
        通知
      </Snackbar>,
    );

    const snackbar = container.querySelector('[role="status"]');
    expect(snackbar?.getAttribute("data-state")).toBe("open");

    await render(
      <Snackbar variant="success" isOpen={false} onExited={onExited}>
        通知
      </Snackbar>,
    );

    const closing = container.querySelector('[role="status"]');
    expect(closing?.getAttribute("data-state")).toBe("closing");
    expect(onExited).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(0);
    });

    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(onExited).toHaveBeenCalledTimes(1);
  });

  it("animationend イベントで一度だけ onExited を呼んで閉じる", async () => {
    const onExited = vi.fn();
    await render(
      <Snackbar variant="warning" isOpen={true} onExited={onExited}>
        警告
      </Snackbar>,
    );

    await render(
      <Snackbar variant="warning" isOpen={false} onExited={onExited}>
        警告
      </Snackbar>,
    );

    const closing = container.querySelector('[role="status"]') as HTMLElement;
    await act(async () => {
      closing.dispatchEvent(new Event("animationend", { bubbles: true }));
    });

    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(onExited).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(onExited).toHaveBeenCalledTimes(1);
  });

  it("閉じるボタンと Escape キーで onClose を呼ぶ", async () => {
    const onClose = vi.fn();
    await render(
      <Snackbar variant="error" onClose={onClose}>
        エラーが発生しました
      </Snackbar>,
    );

    const closeButton = container.querySelector('button[aria-label="閉じる"]') as HTMLButtonElement;
    await act(async () => {
      closeButton.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    await render(
      <Snackbar variant="error" isOpen={true} onClose={onClose}>
        エラーが発生しました
      </Snackbar>,
    );

    const alert = container.querySelector('[role="alert"]') as HTMLElement;
    await act(async () => {
      alert.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("duration 経過で自動クローズし、ホバー中はタイマーを一時停止する", async () => {
    const onClose = vi.fn();
    await render(
      <Snackbar variant="success" duration={3000} onClose={onClose}>
        保存しました
      </Snackbar>,
    );

    const snackbar = container.querySelector('[role="status"]') as HTMLElement;

    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      snackbar.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      snackbar.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
    });

    await act(async () => {
      vi.advanceTimersByTime(1499);
    });
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("SnackbarProvider と useSnackbar で複数の通知を管理できる", async () => {
    let api: ReturnType<typeof useSnackbar> | undefined;
    const Probe = () => {
      api = useSnackbar();
      return null;
    };

    await render(
      <SnackbarProvider maxVisible={2}>
        <Probe />
      </SnackbarProvider>,
    );

    await act(async () => {
      api?.success("1件目");
      api?.warning("2件目");
    });

    expect(document.body.querySelectorAll('[role="status"]')).toHaveLength(2);

    await act(async () => {
      api?.error("3件目");
    });

    const first = document.body.querySelector('[role="status"]');
    expect(first?.getAttribute("data-state")).toBe("closing");

    await act(async () => {
      vi.advanceTimersByTime(0);
    });

    expect(document.body.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(document.body.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });
});
