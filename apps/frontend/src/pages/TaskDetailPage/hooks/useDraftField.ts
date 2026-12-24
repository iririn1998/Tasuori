import { useState } from "react";
import { flushSync } from "react-dom";
import type { TextFieldProps } from "react-aria-components";
import * as v from "valibot";
import { isComposing } from "@/utils/isComposing.ts";

type UseDraftFieldOptions<T> = {
  value: string;
  schema: v.GenericSchema<string, T>;
  onSave: (value: T) => void;
};

export const useDraftField = <T>({ value, schema, onSave }: UseDraftFieldOptions<T>) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>();

  const cancel = () => {
    setDraft(null);
    setErrorMessage(undefined);
  };

  const save = () => {
    if (draft === null || draft === value) {
      cancel();
      return;
    }
    const result = v.safeParse(schema, draft);
    if (result.success) {
      cancel();
      onSave(result.output);
    } else {
      setErrorMessage(result.issues[0].message);
    }
  };

  const fieldProps = {
    value: draft ?? value,
    isInvalid: errorMessage !== undefined,
    onChange: setDraft,
    onBlur: save,
    onKeyDown: (event) => {
      if (isComposing(event.nativeEvent) || !(event.target instanceof HTMLElement)) {
        return;
      }
      if (event.key === "Escape") {
        // 入力を戻してからフォーカスを外し、onBlur で保存されないようにする
        flushSync(cancel);
        event.target.blur();
      } else if (event.key === "Enter") {
        event.preventDefault();
        event.target.blur();
      }
    },
  } satisfies TextFieldProps;

  return { fieldProps, errorMessage };
};
