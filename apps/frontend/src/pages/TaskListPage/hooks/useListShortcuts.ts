import { useEffect, type RefObject } from "react";

const arrowKeys = new Map([
  ["j", "ArrowDown"],
  ["k", "ArrowUp"],
  ["ArrowDown", "ArrowDown"],
  ["ArrowUp", "ArrowUp"],
]);

const ignoredTargets = [
  'input:not([type="checkbox"])',
  "textarea",
  "[contenteditable]",
  '[role="listbox"]',
  '[role="dialog"]',
].join(",");

export const useListShortcuts = (tableRef: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { target } = event;
      const isLetter = event.key.length === 1;
      const arrowKey = arrowKeys.get(isLetter ? event.key.toLowerCase() : event.key);
      if (
        !arrowKey ||
        !(target instanceof HTMLElement) ||
        target.closest(ignoredTargets) ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      const isInTable = tableRef.current?.contains(target);
      // 矢印キーは表やボタンが自分で処理するため、どこにもフォーカスがないときだけ引き受ける
      if (!isLetter && target !== document.body) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      if (isInTable) {
        target.dispatchEvent(
          new KeyboardEvent("keydown", { key: arrowKey, bubbles: true, cancelable: true }),
        );
      } else {
        tableRef.current?.focus();
      }
    };

    // 表が文字の入力として扱い、一致する行へ移動する前に処理する
    document.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => document.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [tableRef]);
};
