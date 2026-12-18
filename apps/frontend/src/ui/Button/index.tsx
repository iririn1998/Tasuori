import { clsx } from "clsx";
import {
  useState,
  type DOMAttributes,
  type ElementType,
  type FocusEventHandler,
  type KeyboardEventHandler,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Button as AriaButton,
  ProgressBar,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import Spinner from "../../assets/spinner.svg?react";
import type { PolymorphicProps } from "../polymorphic.ts";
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

type ButtonRenderProps = {
  className: string;
  children?: ReactNode;
  "data-pressed"?: true;
  onKeyDown: KeyboardEventHandler<HTMLElement>;
  onKeyUp: KeyboardEventHandler<HTMLElement>;
  onBlur: FocusEventHandler<HTMLElement>;
};

type PolymorphicButtonProps = DOMAttributes<HTMLElement> & {
  className: string;
  render: (props: ButtonRenderProps) => ReactElement;
};

const PolymorphicButton = ({
  render,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: PolymorphicButtonProps) => {
  const [isKeyboardPressed, setIsKeyboardPressed] = useState(false);
  return render({
    ...props,
    "data-pressed": isKeyboardPressed || undefined,
    onKeyDown: (e) => {
      onKeyDown?.(e);
      if (e.key === "Enter") setIsKeyboardPressed(true);
    },
    onKeyUp: (e) => {
      onKeyUp?.(e);
      if (e.key === "Enter") setIsKeyboardPressed(false);
    },
    onBlur: (e) => {
      onBlur?.(e);
      setIsKeyboardPressed(false);
    },
  });
};

type ButtonProps<T extends ElementType> = PolymorphicProps<T, ButtonRenderProps> & {
  className?: string;
};

type ButtonImplProps = DOMAttributes<HTMLElement> & {
  as?: ElementType;
  render?: (props: ButtonRenderProps) => ReactElement;
  className?: string;
};

export const Button = <T extends ElementType = typeof DefaultButton>(props: ButtonProps<T>) => {
  const { as: Component, render, className, ...rest } = props as ButtonImplProps;
  const buttonClassName = clsx(styles.button, className);
  if (render !== undefined) {
    return <PolymorphicButton {...rest} className={buttonClassName} render={render} />;
  }
  if (Component !== undefined) {
    return (
      <PolymorphicButton
        {...rest}
        className={buttonClassName}
        render={(renderProps) => <Component {...renderProps} />}
      />
    );
  }
  return <DefaultButton {...(rest as AriaButtonProps)} className={buttonClassName} />;
};
