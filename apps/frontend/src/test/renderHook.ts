import { act, createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";

export const renderHook = <T>(useHook: () => T) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  const result = {} as { current: T };

  const HookRunner = () => {
    const value = useHook();
    useEffect(() => {
      result.current = value;
    });
    return null;
  };

  act(() => root.render(createElement(HookRunner)));
  onTestFinished(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  return result;
};
