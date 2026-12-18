import type { LinkComponent, LinkComponentProps } from "@tanstack/react-router";
import { clsx } from "clsx";
import type { ComponentPropsWithRef, ElementType } from "react";
import {
  Button as AriaButton,
  ProgressBar,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import Spinner from "../../assets/spinner.svg?react";
import styles from "./index.module.css";

const DefaultButton = ({ children, ...props }: AriaButtonProps) => {
  return (
    <AriaButton {...props}>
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

type PropsOf<T extends ElementType> =
  T extends LinkComponent<infer TComp> ? LinkComponentProps<TComp> : ComponentPropsWithRef<T>;

type ButtonProps<T extends ElementType> = Omit<PropsOf<T>, "as" | "className" | "style"> & {
  as?: T;
  className?: string;
};

export const Button = <T extends ElementType = typeof DefaultButton>({
  as,
  className,
  ...props
}: ButtonProps<T>) => {
  const Component: ElementType = as ?? DefaultButton;
  return <Component {...props} className={clsx(styles.button, className)} />;
};
