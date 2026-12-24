import type { ReactNode } from "react";
import { CheckIcon, MinusIcon } from "lucide-react";
import { CheckboxButton, CheckboxField, type CheckboxFieldProps } from "react-aria-components";
import styles from "./index.module.css";

type CheckboxProps = Omit<CheckboxFieldProps, "children" | "className" | "style"> & {
  children?: ReactNode;
};

export const Checkbox = ({ children, ...props }: CheckboxProps) => {
  return (
    <CheckboxField {...props} className={styles["ui-checkbox"]}>
      <CheckboxButton className={styles.button}>
        {({ isSelected, isIndeterminate }) => (
          <>
            <span className={styles.box}>
              {isIndeterminate && <MinusIcon aria-hidden className={styles.icon} />}
              {isSelected && !isIndeterminate && <CheckIcon aria-hidden className={styles.icon} />}
            </span>
            {children}
          </>
        )}
      </CheckboxButton>
    </CheckboxField>
  );
};
