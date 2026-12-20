import { useId, useImperativeHandle, type Ref } from "react";
import { Input } from "react-aria-components";
import { useCodeField } from "./hooks/useCodeField.ts";
import styles from "./index.module.css";

export type CodeFieldHandle = {
  focus: () => void;
};

type CodeFieldProps = {
  label: string;
  length: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  onBlur?: () => void;
  isInvalid?: boolean;
  errorMessage?: string;
  autoFocus?: boolean;
  "aria-describedby"?: string;
  ref?: Ref<CodeFieldHandle>;
};

export const CodeField = ({
  label,
  length,
  value,
  onChange,
  onComplete,
  onBlur,
  isInvalid,
  errorMessage,
  autoFocus,
  "aria-describedby": ariaDescribedby,
  ref,
}: CodeFieldProps) => {
  const labelId = useId();
  const errorId = useId();
  const { getInputProps, focus } = useCodeField({ length, value, onChange, onComplete });
  useImperativeHandle(ref, () => ({ focus }));
  const hasError = Boolean(isInvalid && errorMessage);
  const describedBy = [ariaDescribedby, hasError ? errorId : undefined].filter(Boolean).join(" ");

  return (
    <div className={styles["code-field"]}>
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            onBlur?.();
          }
        }}
        className={styles.inputs}
      >
        {Array.from({ length }, (_, index) => (
          <Input
            key={index}
            {...getInputProps(index)}
            aria-label={`${index + 1} 桁目`}
            aria-describedby={describedBy || undefined}
            aria-invalid={isInvalid || undefined}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus={autoFocus && index === 0}
            className={styles.input}
          />
        ))}
      </div>
      {hasError && (
        <span id={errorId} className={styles.error}>
          {errorMessage}
        </span>
      )}
    </div>
  );
};
