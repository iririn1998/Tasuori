import { clsx } from "clsx";
import type { Ref } from "react";
import {
  Button as AriaButton,
  ProgressBar,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import Spinner from "@/assets/spinner.svg?react";
import styles from "./index.module.css";

type DefaultButtonProps = Omit<AriaButtonProps, "className"> & {
  className?: string;
  ref?: Ref<HTMLButtonElement>;
};

export const DefaultButton = ({ children, className, ...props }: DefaultButtonProps) => {
  return (
    <AriaButton {...props} className={clsx(styles["default-button"], className)}>
      {composeRenderProps(children, (children, { isPending }) => (
        <>
          <span className={styles.label}>{children}</span>
          {isPending && (
            <ProgressBar isIndeterminate aria-label="処理中" className={styles.spinner}>
              <Spinner aria-hidden />
            </ProgressBar>
          )}
        </>
      ))}
    </AriaButton>
  );
};
