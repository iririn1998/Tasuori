import { useEffect, useLayoutEffect, useRef, useState, type PropsWithChildren } from "react";
import { SnackbarContext, type SnackbarProps } from "@/hooks/useSnackbar.ts";
import { Snackbar } from "@/ui/Snackbar/index.tsx";
import styles from "./index.module.css";

const AUTO_CLOSE_MS = 4000;
const ANIMATION_DURATION_MS = 220;
const ANIMATION_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const MAX_SNACKBARS = 10;

const getCurrentTranslateY = (element: HTMLElement) => {
  const { transform } = window.getComputedStyle(element);
  if (!transform || transform === "none") return 0;
  return new DOMMatrixReadOnly(transform).m42;
};

type SnackbarItem = SnackbarProps & {
  id: string;
  closingBottom?: number;
};

type SnackbarEntryProps = {
  item: SnackbarItem;
  onStartClose: (id: string) => void;
  onRemove: (item: SnackbarItem) => void;
  ref: (element: HTMLDivElement | null) => void;
};

const SnackbarEntry = ({ item, onStartClose, onRemove, ref }: SnackbarEntryProps) => {
  const isClosing = item.closingBottom !== undefined;

  useEffect(() => {
    if (item.status !== "success" || isClosing) return;

    const timer = window.setTimeout(() => onStartClose(item.id), AUTO_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [item.id, item.status, isClosing, onStartClose]);

  useEffect(() => {
    if (!isClosing) return;

    const timer = window.setTimeout(() => onRemove(item), ANIMATION_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [isClosing, item, onRemove]);

  return (
    <div
      ref={ref}
      className={styles.entry}
      data-closing={isClosing || undefined}
      style={isClosing ? { bottom: item.closingBottom } : undefined}
    >
      <div className={styles.content}>
        <Snackbar
          status={item.status}
          message={item.message}
          onClose={() => onStartClose(item.id)}
        />
      </div>
    </div>
  );
};

export const SnackbarProvider = ({ children }: PropsWithChildren) => {
  const [snackbars, setSnackbars] = useState<SnackbarItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const entryRefs = useRef(new Map<string, HTMLDivElement>());
  const prevPositionsRef = useRef(new Map<string, number>());
  const animationsRef = useRef(new Map<string, Animation>());
  const nextIdRef = useRef(0);

  const getClosingBottom = (id: string) => {
    const container = containerRef.current;
    const element = entryRefs.current.get(id);
    if (!container || !element) return undefined;
    return container.offsetHeight - (element.offsetTop + element.offsetHeight);
  };

  const showSnackbar = (props: SnackbarProps) => {
    nextIdRef.current += 1;
    const newItem: SnackbarItem = { ...props, id: String(nextIdRef.current) };

    setSnackbars((prev) => {
      let excess =
        prev.filter((item) => item.closingBottom === undefined).length + 1 - MAX_SNACKBARS;
      if (excess <= 0) return [...prev, newItem];

      const next: SnackbarItem[] = [];
      for (const item of prev) {
        if (item.closingBottom === undefined && excess > 0) {
          excess -= 1;
          const closingBottom = getClosingBottom(item.id);
          if (closingBottom !== undefined) {
            next.push({ ...item, closingBottom });
          }
          continue;
        }
        next.push(item);
      }
      next.push(newItem);
      return next;
    });
  };

  const startClose = (id: string) => {
    const closingBottom = getClosingBottom(id) ?? 0;

    setSnackbars((prev) =>
      prev.map((item) =>
        item.id === id && item.closingBottom === undefined ? { ...item, closingBottom } : item,
      ),
    );
  };

  const removeSnackbar = (item: SnackbarItem) => {
    setSnackbars((prev) => prev.filter((snackbar) => snackbar.id !== item.id));
    item.onClose?.();
  };

  useLayoutEffect(() => {
    const container = containerRef.current;
    const nextPositions = new Map<string, number>();

    if (container) {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      for (const item of snackbars) {
        if (item.closingBottom !== undefined) continue;

        const element = entryRefs.current.get(item.id);
        if (!element) continue;

        const position = element.offsetTop - container.offsetHeight;
        nextPositions.set(item.id, position);

        const prevPosition = prevPositionsRef.current.get(item.id);
        if (prevPosition === undefined || prevPosition === position || reducedMotion) continue;

        const currentTranslateY = getCurrentTranslateY(element);
        const deltaY = prevPosition + currentTranslateY - position;
        animationsRef.current.get(item.id)?.cancel();
        animationsRef.current.delete(item.id);
        if (deltaY === 0) continue;

        if (typeof element.animate === "function") {
          const animation = element.animate(
            [{ transform: `translateY(${deltaY}px)` }, { transform: "translateY(0)" }],
            { duration: ANIMATION_DURATION_MS, easing: ANIMATION_EASING },
          );
          if (animation) {
            animationsRef.current.set(item.id, animation);
          }
        }
      }
    }

    for (const id of animationsRef.current.keys()) {
      if (!nextPositions.has(id)) animationsRef.current.delete(id);
    }
    prevPositionsRef.current = nextPositions;
  }, [snackbars]);

  return (
    <SnackbarContext value={{ showSnackbar }}>
      {children}
      {snackbars.length > 0 && (
        <div ref={containerRef} className={styles["snackbar-container"]}>
          {snackbars.map((item) => (
            <SnackbarEntry
              key={item.id}
              item={item}
              onStartClose={startClose}
              onRemove={removeSnackbar}
              ref={(element) => {
                if (element) {
                  entryRefs.current.set(item.id, element);
                } else {
                  entryRefs.current.delete(item.id);
                }
              }}
            />
          ))}
        </div>
      )}
    </SnackbarContext>
  );
};
