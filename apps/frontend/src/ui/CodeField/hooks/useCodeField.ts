import {
  useRef,
  type ChangeEvent,
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { clamp } from "es-toolkit";

const toDigits = (text: string) => text.normalize("NFKC").replace(/\D/g, "");

type UseCodeFieldOptions = {
  length: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
};

export const useCodeField = ({ length, value, onChange, onComplete }: UseCodeFieldOptions) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const activeIndex = Math.min(value.length, length - 1);

  const focusAt = (index: number) => {
    inputRefs.current[clamp(index, 0, length - 1)]?.focus();
  };

  const commit = (next: string, focusIndex: number) => {
    onChange(next);
    focusAt(focusIndex);
    if (next.length === length && next !== value) {
      onComplete?.(next);
    }
  };

  const insert = (index: number, digits: string) => {
    const at = digits.length >= length ? 0 : Math.min(index, value.length);
    const next = value.slice(0, at) + digits + value.slice(at + digits.length);
    commit(next.slice(0, length), at + digits.length);
  };

  const remove = (index: number) => {
    if (index >= 0) {
      commit(value.slice(0, index) + value.slice(index + 1), index);
    }
  };

  const handleChange = (index: number, event: ChangeEvent<HTMLInputElement>) => {
    const { value: raw, selectionStart } = event.currentTarget;
    if (raw === "") {
      remove(index);
      return;
    }
    const hasDigit = index < value.length;
    const typed = hasDigit && raw.length === 2 ? raw.charAt((selectionStart ?? 2) - 1) : raw;
    const digits = toDigits(typed);
    if (digits) {
      insert(index, digits);
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    const actions: Partial<Record<string, () => void>> = {
      Backspace: () => remove(Math.min(index, value.length - 1)),
      ArrowLeft: () => focusAt(index - 1),
      ArrowRight: () => focusAt(Math.min(index + 1, value.length)),
    };
    const action = actions[event.key];
    if (action && !event.nativeEvent.isComposing) {
      event.preventDefault();
      action();
    }
  };

  const getInputProps = (index: number) => ({
    ref: (element: HTMLInputElement | null) => {
      inputRefs.current[index] = element;
    },
    tabIndex: index === activeIndex ? 0 : -1,
    value: value.charAt(index),
    onChange: (event: ChangeEvent<HTMLInputElement>) => handleChange(index, event),
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => handleKeyDown(index, event),
    onPaste: (event: ClipboardEvent<HTMLInputElement>) => {
      event.preventDefault();
      const digits = toDigits(event.clipboardData.getData("text"));
      if (digits) {
        insert(index, digits);
      }
    },
    onMouseDown: (event: MouseEvent<HTMLInputElement>) => {
      if (index > activeIndex) {
        event.preventDefault();
        focusAt(activeIndex);
      }
    },
    onFocus: (event: FocusEvent<HTMLInputElement>) => event.currentTarget.select(),
  });

  return { getInputProps, focus: () => focusAt(0) };
};
