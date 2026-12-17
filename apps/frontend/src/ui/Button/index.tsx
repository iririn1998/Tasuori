import { clsx } from "clsx";
import {
  Button as AriaButton,
  ProgressBar,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import Spinner from "../../assets/spinner.svg?react";
import styles from "./Button.module.css";

type ButtonProps = Omit<AriaButtonProps, "className" | "style"> & {
  className?: string;
};

export const Button = ({ className, children, ...props }: ButtonProps) => {
  return (
    <AriaButton {...props} className={clsx(styles.button, className)}>
      {composeRenderProps(children, (children, { isPending }) => (
        <>
          {isPending && (
            <ProgressBar isIndeterminate aria-label="処理中" className={styles.spinner}>
              <Spinner aria-hidden />
            </ProgressBar>
          )}
          {children}
        </>
      ))}
    </AriaButton>
  );
};
