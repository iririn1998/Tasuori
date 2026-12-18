import type { LinkComponent, LinkComponentProps } from "@tanstack/react-router";
import { clsx } from "clsx";
import {
  useState,
  type ComponentPropsWithRef,
  type DOMAttributes,
  type ElementType,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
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

type PolymorphicButtonProps = DOMAttributes<HTMLElement> & {
  as: ElementType;
};

const PolymorphicButton = ({
  as: Component,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: PolymorphicButtonProps) => {
  const [isKeyboardPressed, setIsKeyboardPressed] = useState(false);
  return (
    <Component
      {...props}
      data-pressed={isKeyboardPressed || undefined}
      onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
        onKeyDown?.(e);
        if (e.key === "Enter") setIsKeyboardPressed(true);
      }}
      onKeyUp={(e: KeyboardEvent<HTMLElement>) => {
        onKeyUp?.(e);
        if (e.key === "Enter") setIsKeyboardPressed(false);
      }}
      onBlur={(e: FocusEvent<HTMLElement>) => {
        onBlur?.(e);
        setIsKeyboardPressed(false);
      }}
    />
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
  const buttonClassName = clsx(styles.button, className);
  if (as === undefined) {
    return <DefaultButton {...props} className={buttonClassName} />;
  }
  return <PolymorphicButton {...props} as={as} className={buttonClassName} />;
};
