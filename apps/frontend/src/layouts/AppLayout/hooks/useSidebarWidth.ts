import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clamp } from "es-toolkit";

export const DEFAULT_SIDEBAR_WIDTH = 256;
export const MIN_SIDEBAR_WIDTH = 200;
export const MAX_SIDEBAR_WIDTH = 480;
export const SIDEBAR_WIDTH_STEP = 16;
export const SIDEBAR_WIDTH_STORAGE_KEY = "tasuori:sidebar-width";

const clampWidth = (width: number) =>
  clamp(Math.round(width), MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH);

const readStoredWidth = () => {
  try {
    const raw = localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) && value > 0 ? clampWidth(value) : DEFAULT_SIDEBAR_WIDTH;
  } catch {
    return DEFAULT_SIDEBAR_WIDTH;
  }
};

const saveWidth = (width: number) => {
  try {
    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(width));
  } catch {}
};

export const useSidebarWidth = () => {
  const [width, setWidth] = useState(readStoredWidth);
  const [isResizing, setIsResizing] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const commitWidth = (next: number) => {
    const clamped = clampWidth(next);
    setWidth(clamped);
    saveWidth(clamped);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    cleanupRef.current?.();

    const startX = event.clientX;
    const startWidth = width;
    let latestWidth = startWidth;
    setIsResizing(true);

    const handleMove = (moveEvent: globalThis.PointerEvent) => {
      latestWidth = clampWidth(startWidth + (moveEvent.clientX - startX));
      setWidth(latestWidth);
    };

    const removeListeners = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
      cleanupRef.current = null;
    };

    const stopResize = () => {
      removeListeners();
      setIsResizing(false);
      if (latestWidth !== startWidth) {
        saveWidth(latestWidth);
      }
    };

    cleanupRef.current = removeListeners;
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const actions: Partial<Record<string, number>> = {
      ArrowLeft: width - SIDEBAR_WIDTH_STEP,
      ArrowRight: width + SIDEBAR_WIDTH_STEP,
      Home: MIN_SIDEBAR_WIDTH,
      End: MAX_SIDEBAR_WIDTH,
    };
    const next = actions[event.key];
    if (next !== undefined) {
      event.preventDefault();
      commitWidth(next);
    }
  };

  const handleDoubleClick = () => commitWidth(DEFAULT_SIDEBAR_WIDTH);

  return { width, isResizing, handlePointerDown, handleKeyDown, handleDoubleClick };
};
