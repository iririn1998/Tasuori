import { act } from "react";
import { renderHook } from "@/test/renderHook.ts";
import { useExpandedKeys } from "./useExpandedKeys.ts";

describe("useExpandedKeys", () => {
  it("defaultExpandedKeys の行を開いて始める", () => {
    const result = renderHook(() => useExpandedKeys({ defaultExpandedKeys: ["1"] }));

    expect(result.current.renderedKeys).toEqual(new Set(["1"]));
    expect(result.current.phases.size).toBe(0);
  });

  it("開くと、すぐに子の行を表示する", () => {
    const onExpandedChange = vi.fn();
    const result = renderHook(() => useExpandedKeys({ onExpandedChange }));

    act(() => result.current.changeRenderedKeys(new Set(["1"])));

    expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(new Set(["1"]));
    expect(result.current.renderedKeys).toEqual(new Set(["1"]));
    expect(result.current.phases).toEqual(new Map([["1", "opening"]]));
  });

  it("閉じると、アニメーションが終わるまで子の行を残す", () => {
    const onExpandedChange = vi.fn();
    const result = renderHook(() =>
      useExpandedKeys({ defaultExpandedKeys: ["1"], onExpandedChange }),
    );

    act(() => result.current.changeRenderedKeys(new Set()));

    expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(new Set());
    expect(result.current.renderedKeys).toEqual(new Set(["1"]));
    expect(result.current.phases).toEqual(new Map([["1", "closing"]]));

    act(() => result.current.finishPhase("1"));

    expect(result.current.renderedKeys).toEqual(new Set());
    expect(result.current.phases.size).toBe(0);
  });

  it("finishClosing で、閉じている途中の行だけをすぐに消す", () => {
    const result = renderHook(() => useExpandedKeys({ defaultExpandedKeys: ["1"] }));

    act(() => result.current.changeRenderedKeys(new Set(["1", "2"])));
    act(() => result.current.changeRenderedKeys(new Set(["2"])));
    act(() => result.current.finishClosing());

    expect(result.current.renderedKeys).toEqual(new Set(["2"]));
    expect(result.current.phases).toEqual(new Map([["2", "opening"]]));
  });

  it("閉じている途中でもう一度押すと、開いた状態に戻す", () => {
    const onExpandedChange = vi.fn();
    const result = renderHook(() =>
      useExpandedKeys({ defaultExpandedKeys: ["1"], onExpandedChange }),
    );

    act(() => result.current.changeRenderedKeys(new Set()));
    act(() => result.current.changeRenderedKeys(new Set()));
    act(() => result.current.finishPhase("1"));

    expect(onExpandedChange).toHaveBeenLastCalledWith(new Set(["1"]));
    expect(result.current.renderedKeys).toEqual(new Set(["1"]));
  });

  it("閉じている途中で別の行を開いても、閉じた行は開いた扱いにしない", () => {
    const onExpandedChange = vi.fn();
    const result = renderHook(() =>
      useExpandedKeys({ defaultExpandedKeys: ["1"], onExpandedChange }),
    );

    act(() => result.current.changeRenderedKeys(new Set()));
    act(() => result.current.changeRenderedKeys(new Set(["1", "2"])));

    expect(onExpandedChange).toHaveBeenLastCalledWith(new Set(["2"]));
  });

  it("expandedKeys を指定したら、その値に従う", () => {
    const result = renderHook(() => useExpandedKeys({ expandedKeys: ["1"] }));

    act(() => result.current.changeRenderedKeys(new Set()));
    act(() => result.current.finishPhase("1"));

    expect(result.current.renderedKeys).toEqual(new Set(["1"]));
  });
});
