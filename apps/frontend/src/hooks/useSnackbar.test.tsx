import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@/providers/SnackbarProvider/index.tsx";
import { useSnackbar } from "./useSnackbar.ts";

const Controls = ({ onClose }: { onClose?: () => void }) => {
  const { showSnackbar } = useSnackbar();
  return (
    <>
      <button onClick={() => showSnackbar({ status: "success", message: "保存しました", onClose })}>
        保存
      </button>
      <button onClick={() => showSnackbar({ status: "success", message: "削除しました" })}>
        削除
      </button>
      <button onClick={() => showSnackbar({ status: "warning", message: "注意してください" })}>
        警告
      </button>
      <button onClick={() => showSnackbar({ status: "error", message: "保存できません" })}>
        エラー
      </button>
    </>
  );
};

describe("useSnackbar", () => {
  let container: HTMLDivElement;
  let root: Root;
  let onClose: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    onClose = vi.fn<() => void>();
    container = document.createElement("div");
    root = createRoot(container);
    act(() => {
      root.render(
        <SnackbarProvider>
          <Controls onClose={onClose} />
        </SnackbarProvider>,
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const messages = () => Array.from(container.querySelectorAll('[role="status"], [role="alert"]'));
  const message = () => messages()[0] ?? null;
  const isClosing = (element: Element | null) => Boolean(element?.closest('[data-closing="true"]'));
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

  it("既定では4秒後に終了アニメーションを経て自動で閉じ、onClose が呼ばれる", () => {
    expect(messages()).toHaveLength(0);
    click("保存");
    expect(message()?.textContent).toBe("保存しました");
    expect(message()?.getAttribute("data-status")).toBe("success");
    expect(onClose).not.toHaveBeenCalled();
    advance(4000);
    expect(isClosing(message())).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    advance(220);
    expect(messages()).toHaveLength(0);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["警告", "status", "注意してください"],
    ["エラー", "alert", "保存できません"],
  ] as const)("%sは自動で閉じず、閉じるボタンで閉じる", (label, role, text) => {
    click(label);
    advance(10000);
    expect(message()?.getAttribute("role")).toBe(role);
    expect(message()?.textContent).toBe(text);
    expect(vi.getTimerCount()).toBe(0);
    click("閉じる");
    expect(isClosing(message())).toBe(true);
    advance(220);
    expect(messages()).toHaveLength(0);
  });

  it("複数同時に表示し、それぞれ独立して4秒後に閉じる", () => {
    click("保存");
    advance(3000);
    click("削除");
    expect(messages().map((element) => element.textContent)).toEqual([
      "保存しました",
      "削除しました",
    ]);
    expect(onClose).not.toHaveBeenCalled();
    advance(1000);
    expect(isClosing(messages()[0])).toBe(true);
    expect(isClosing(messages()[1])).toBe(false);
    advance(220);
    expect(messages().map((element) => element.textContent)).toEqual(["削除しました"]);
    expect(onClose).toHaveBeenCalledTimes(1);
    advance(2779);
    expect(messages().map((element) => element.textContent)).toEqual(["削除しました"]);
    advance(1);
    expect(isClosing(message())).toBe(true);
    advance(220);
    expect(messages()).toHaveLength(0);
  });

  it("閉じるボタンで対象のスナックバーだけを閉じ、onClose が呼ばれる", () => {
    click("保存");
    click("削除");
    click("閉じる");
    expect(isClosing(message())).toBe(true);
    advance(220);
    expect(messages().map((element) => element.textContent)).toEqual(["削除しました"]);
    expect(vi.getTimerCount()).toBe(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    click("閉じる");
    advance(220);
    expect(messages()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("onClose 内で次のスナックバーを表示できる", () => {
    let called = false;
    onClose.mockImplementation(() => {
      if (called) return;
      called = true;
      click("削除");
    });

    click("保存");
    click("閉じる");
    advance(220);
    expect(messages().map((element) => element.textContent)).toEqual(["削除しました"]);
    expect(onClose).toHaveBeenCalledTimes(1);
    advance(4000);
    advance(220);
    expect(messages()).toHaveLength(0);
  });

  it("追加や削除開始と同時に、他のスナックバーの移動アニメーションを開始する", () => {
    let animatedTransform = "none";
    let cancelled = false;
    const cancel = vi.fn(() => {
      cancelled = true;
    });
    const animate = vi.fn(() => ({ cancel }));
    const animateDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
    const offsetHeightDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight",
    );
    const offsetTopDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetTop");
    const getComputedStyleSpy = vi
      .spyOn(window, "getComputedStyle")
      .mockImplementation(
        () => ({ transform: cancelled ? "none" : animatedTransform }) as CSSStyleDeclaration,
      );

    const activeChildren = (element: HTMLElement) =>
      Array.from(element.children).filter((child) => child.getAttribute("data-closing") !== "true");

    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value: animate,
    });
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        const element = this as HTMLElement;
        return element.parentElement === container ? activeChildren(element).length * 62 - 12 : 50;
      },
    });
    Object.defineProperty(HTMLElement.prototype, "offsetTop", {
      configurable: true,
      get() {
        const element = this as HTMLElement;
        const siblings = element.parentElement ? activeChildren(element.parentElement) : [];
        return Math.max(0, siblings.indexOf(element)) * 62;
      },
    });

    try {
      click("保存");
      click("削除");
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate).toHaveBeenCalledWith(
        [{ transform: "translateY(62px)" }, { transform: "translateY(0)" }],
        { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );

      animate.mockClear();
      cancel.mockClear();
      animatedTransform = "matrix(1, 0, 0, 1, 0, 50)";
      const closeButtons = container.querySelectorAll('button[aria-label="閉じる"]');
      act(() => (closeButtons[1] as HTMLButtonElement).click());

      expect(cancel).toHaveBeenCalledTimes(1);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate).toHaveBeenCalledWith(
        [{ transform: "translateY(-12px)" }, { transform: "translateY(0)" }],
        { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
      expect(isClosing(messages()[1])).toBe(true);

      animate.mockClear();
      advance(220);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      getComputedStyleSpy.mockRestore();
      if (animateDescriptor) {
        Object.defineProperty(HTMLElement.prototype, "animate", animateDescriptor);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "animate");
      }
      if (offsetHeightDescriptor) {
        Object.defineProperty(HTMLElement.prototype, "offsetHeight", offsetHeightDescriptor);
      }
      if (offsetTopDescriptor) {
        Object.defineProperty(HTMLElement.prototype, "offsetTop", offsetTopDescriptor);
      }
    }
  });

  it("最大10件まで表示し、11件目以降は最も古い通知から終了アニメーションを経て閉じる", () => {
    let nextIndex = 1;
    const addWithNumber = () => {
      const index = nextIndex++;
      return { status: "error" as const, message: `通知${index}` };
    };
    const SequenceControls = () => {
      const { showSnackbar } = useSnackbar();
      return (
        <>
          <button onClick={() => showSnackbar({ ...addWithNumber(), onClose })}>
            番号付き追加
          </button>
          <button
            onClick={() => {
              for (let i = 0; i < 12; i += 1) {
                showSnackbar(addWithNumber());
              }
            }}
          >
            まとめて追加
          </button>
        </>
      );
    };

    act(() => {
      root.render(
        <SnackbarProvider>
          <SequenceControls />
        </SnackbarProvider>,
      );
    });

    for (let i = 0; i < 10; i += 1) {
      click("番号付き追加");
    }
    expect(messages()).toHaveLength(10);
    expect(messages().every((element) => !isClosing(element))).toBe(true);

    click("番号付き追加");
    expect(isClosing(messages()[0])).toBe(true);
    expect(messages().filter((element) => !isClosing(element))).toHaveLength(10);
    expect(onClose).not.toHaveBeenCalled();

    advance(220);
    expect(messages().map((element) => element.textContent)).toEqual([
      "通知2",
      "通知3",
      "通知4",
      "通知5",
      "通知6",
      "通知7",
      "通知8",
      "通知9",
      "通知10",
      "通知11",
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);

    click("閉じる");
    expect(isClosing(messages()[0])).toBe(true);
    click("番号付き追加");
    expect(isClosing(messages()[1])).toBe(false);
    advance(220);
    expect(messages().map((element) => element.textContent)).toEqual([
      "通知3",
      "通知4",
      "通知5",
      "通知6",
      "通知7",
      "通知8",
      "通知9",
      "通知10",
      "通知11",
      "通知12",
    ]);
    expect(onClose).toHaveBeenCalledTimes(2);

    click("まとめて追加");
    const activeMessages = messages().filter((element) => !isClosing(element));
    const closingMessages = messages().filter((element) => isClosing(element));
    expect(closingMessages).toHaveLength(10);
    expect(activeMessages.map((element) => element.textContent)).toEqual([
      "通知15",
      "通知16",
      "通知17",
      "通知18",
      "通知19",
      "通知20",
      "通知21",
      "通知22",
      "通知23",
      "通知24",
    ]);
    advance(220);
    expect(messages().map((element) => element.textContent)).toEqual([
      "通知15",
      "通知16",
      "通知17",
      "通知18",
      "通知19",
      "通知20",
      "通知21",
      "通知22",
      "通知23",
      "通知24",
    ]);
    expect(onClose).toHaveBeenCalledTimes(12);
  });

  it("crypto.randomUUID が利用できない環境でも通知を表示して閉じられる", () => {
    vi.stubGlobal("crypto", {});
    click("保存");
    click("削除");
    expect(messages().map((element) => element.textContent)).toEqual([
      "保存しました",
      "削除しました",
    ]);
    advance(4000);
    advance(220);
    expect(messages()).toHaveLength(0);
  });
});
