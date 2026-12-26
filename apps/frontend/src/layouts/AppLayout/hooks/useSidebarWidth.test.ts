import { act, type KeyboardEvent, type PointerEvent } from "react";
import { renderHook } from "@/test/renderHook.ts";
import {
  DEFAULT_SIDEBAR_WIDTH,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_STEP,
  SIDEBAR_WIDTH_STORAGE_KEY,
  useSidebarWidth,
} from "./useSidebarWidth.ts";

const createPointerDownEvent = (clientX: number, button = 0) => {
  const preventDefault = vi.fn();
  const event = { button, clientX, preventDefault } as unknown as PointerEvent<HTMLDivElement>;
  return { event, preventDefault };
};

const createKeyDownEvent = (key: string) => {
  const preventDefault = vi.fn();
  const event = { key, preventDefault } as unknown as KeyboardEvent<HTMLDivElement>;
  return { event, preventDefault };
};

const dispatchPointerEvent = (type: string, clientX = 0) => {
  const event = new PointerEvent(type, { clientX });
  window.dispatchEvent(event);
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useSidebarWidth", () => {
  it("保存された幅がなければ、初期幅で始める", () => {
    const result = renderHook(() => useSidebarWidth());

    expect(result.current.width).toBe(DEFAULT_SIDEBAR_WIDTH);
    expect(result.current.isResizing).toBe(false);
  });

  it("保存された幅があれば、範囲内に収めて復元する", () => {
    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "320");
    expect(renderHook(() => useSidebarWidth()).current.width).toBe(320);

    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "100");
    expect(renderHook(() => useSidebarWidth()).current.width).toBe(MIN_SIDEBAR_WIDTH);

    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "999");
    expect(renderHook(() => useSidebarWidth()).current.width).toBe(MAX_SIDEBAR_WIDTH);
  });

  it("保存された値が不正な場合は、初期幅で始める", () => {
    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "abc");
    expect(renderHook(() => useSidebarWidth()).current.width).toBe(DEFAULT_SIDEBAR_WIDTH);

    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "0");
    expect(renderHook(() => useSidebarWidth()).current.width).toBe(DEFAULT_SIDEBAR_WIDTH);

    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "-100");
    expect(renderHook(() => useSidebarWidth()).current.width).toBe(DEFAULT_SIDEBAR_WIDTH);
  });

  it("localStorage にアクセスできなくても、初期幅で動作する", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const result = renderHook(() => useSidebarWidth());

    expect(result.current.width).toBe(DEFAULT_SIDEBAR_WIDTH);
    act(() => result.current.handleKeyDown(createKeyDownEvent("ArrowRight").event));
    expect(result.current.width).toBe(DEFAULT_SIDEBAR_WIDTH + SIDEBAR_WIDTH_STEP);
  });

  it("ドラッグで幅を調整し、離したときに保存する", () => {
    const result = renderHook(() => useSidebarWidth());
    const { event: downEvent, preventDefault } = createPointerDownEvent(256);

    act(() => result.current.handlePointerDown(downEvent));
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(result.current.isResizing).toBe(true);

    act(() => dispatchPointerEvent("pointermove", 320.4));
    expect(result.current.width).toBe(320);
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBeNull();

    act(() => dispatchPointerEvent("pointerup"));
    expect(result.current.isResizing).toBe(false);
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe("320");
  });

  it("ドラッグで最小・最大幅を超えない", () => {
    const result = renderHook(() => useSidebarWidth());

    act(() => result.current.handlePointerDown(createPointerDownEvent(256).event));
    act(() => dispatchPointerEvent("pointermove", 0));
    expect(result.current.width).toBe(MIN_SIDEBAR_WIDTH);

    act(() => dispatchPointerEvent("pointermove", 1000));
    expect(result.current.width).toBe(MAX_SIDEBAR_WIDTH);

    act(() => dispatchPointerEvent("pointercancel"));
    expect(result.current.isResizing).toBe(false);
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe(String(MAX_SIDEBAR_WIDTH));
  });

  it("主ボタン以外の押下や、移動なしのクリックでは保存しない", () => {
    const result = renderHook(() => useSidebarWidth());
    const { event: rightClick, preventDefault } = createPointerDownEvent(256, 2);

    act(() => result.current.handlePointerDown(rightClick));
    expect(result.current.isResizing).toBe(false);
    expect(preventDefault).not.toHaveBeenCalled();

    act(() => result.current.handlePointerDown(createPointerDownEvent(256).event));
    act(() => dispatchPointerEvent("pointerup"));
    expect(result.current.isResizing).toBe(false);
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBeNull();
  });

  it("キーボードで幅を調整して保存し、その他のキーは無視する", () => {
    const result = renderHook(() => useSidebarWidth());

    const { event: otherKey, preventDefault: otherPreventDefault } = createKeyDownEvent("a");
    act(() => result.current.handleKeyDown(otherKey));
    expect(otherPreventDefault).not.toHaveBeenCalled();
    expect(result.current.width).toBe(DEFAULT_SIDEBAR_WIDTH);

    const { event: rightKey, preventDefault: rightPreventDefault } =
      createKeyDownEvent("ArrowRight");
    act(() => result.current.handleKeyDown(rightKey));
    expect(rightPreventDefault).toHaveBeenCalledOnce();
    expect(result.current.width).toBe(DEFAULT_SIDEBAR_WIDTH + SIDEBAR_WIDTH_STEP);
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe(
      String(DEFAULT_SIDEBAR_WIDTH + SIDEBAR_WIDTH_STEP),
    );

    act(() => result.current.handleKeyDown(createKeyDownEvent("ArrowLeft").event));
    expect(result.current.width).toBe(DEFAULT_SIDEBAR_WIDTH);

    act(() => result.current.handleKeyDown(createKeyDownEvent("Home").event));
    expect(result.current.width).toBe(MIN_SIDEBAR_WIDTH);

    act(() => result.current.handleKeyDown(createKeyDownEvent("End").event));
    expect(result.current.width).toBe(MAX_SIDEBAR_WIDTH);
  });

  it("ダブルクリックで初期幅に戻して保存する", () => {
    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "360");
    const result = renderHook(() => useSidebarWidth());

    act(() => result.current.handleDoubleClick());
    expect(result.current.width).toBe(DEFAULT_SIDEBAR_WIDTH);
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe(String(DEFAULT_SIDEBAR_WIDTH));
  });
});
