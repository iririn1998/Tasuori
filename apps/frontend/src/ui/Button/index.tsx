import { clsx } from "clsx";
import {
  Button as AriaButton,
  ProgressBar,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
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
              <svg viewBox="0 0 16 16" className={styles.spinnerIcon} aria-hidden>
                <circle cx="8" cy="8" r="6.5" className={styles.spinnerTrack} />
                <circle cx="8" cy="8" r="6.5" className={styles.spinnerArc} />
              </svg>
            </ProgressBar>
          )}
          {children}
        </>
      ))}
    </AriaButton>
  );
};
