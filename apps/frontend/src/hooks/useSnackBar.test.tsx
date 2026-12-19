import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackBarProvider } from "@/ui/Snackbar/Provider.tsx";
import { useSnackBar } from "./useSnackBar.ts";

const Controls = () => {
  const { showSnackBar, hideSnackBar } = useSnackBar();
  return (
    <>
      <button onClick={() => showSnackBar("保存しました")}>保存</button>
      <button onClick={() => showSnackBar("削除しました", 2000)}>削除</button>
      <button onClick={() => showSnackBar("保存できません", { status: "error", durationMs: 5000 })}>
        エラー
      </button>
      <button onClick={hideSnackBar}>非表示</button>
    </>
  );
};

describe("useSnackBar", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    root = createRoot(container);
    act(() => {
      root.render(
        <SnackBarProvider>
          <Controls />
        </SnackBarProvider>,
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const message = () => container.querySelector('[role="status"], [role="alert"]');
  const click = (label: string) => {
    const button = Array.from(container.querySelectorAll("button")).find(
      (element) => element.textContent === label || element.getAttribute("aria-label") === label,
    );
    act(() => button!.click());
  };
  const advance = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };

  it("既定では4秒後に自動で閉じる", () => {
    expect(message()).toBeNull();
    click("保存");
    expect(message()?.textContent).toBe("保存しました");
    expect(message()?.getAttribute("data-status")).toBe("success");
    advance(4000);
    expect(message()).toBeNull();
  });

  it("エラーは alert として指定した時間だけ表示する", () => {
    click("エラー");
    advance(4999);
    expect(message()?.getAttribute("role")).toBe("alert");
    expect(message()?.textContent).toBe("保存できません");
    advance(1);
    expect(message()).toBeNull();
  });

  it.each([
    ["保存", "保存しました", 4000],
    ["削除", "削除しました", 2000],
  ] as const)("表示中に「%s」を押すとその時点から表示時間を数え直す", (label, text, duration) => {
    click("保存");
    advance(3000);
    click(label);
    advance(duration - 1);
    expect(message()?.textContent).toBe(text);
    advance(1);
    expect(message()).toBeNull();
  });

  it.each(["閉じる", "非表示"])("%s ボタンで手動で閉じる", (label) => {
    click("保存");
    click(label);
    expect(message()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
