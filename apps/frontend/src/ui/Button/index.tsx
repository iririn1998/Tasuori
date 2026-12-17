import {
  Link,
  type AnyRouter,
  type LinkComponentProps,
  type RegisteredRouter,
} from "@tanstack/react-router";
import { clsx } from "clsx";
import type { ReactElement } from "react";
import {
  Button as AriaButton,
  ProgressBar,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import Spinner from "../../assets/spinner.svg?react";
import styles from "./index.module.css";

type ButtonAsButtonProps = Omit<AriaButtonProps, "className" | "style"> & {
  as?: undefined;
  className?: string;
};

type ButtonAsLinkProps<
  TRouter extends AnyRouter = RegisteredRouter,
  TFrom extends string = string,
  TTo extends string | undefined = undefined,
  TMaskFrom extends string = TFrom,
  TMaskTo extends string = "",
> = LinkComponentProps<"a", TRouter, TFrom, TTo, TMaskFrom, TMaskTo> & {
  as: typeof Link;
};

type ButtonComponent = {
  <
    TRouter extends AnyRouter = RegisteredRouter,
    const TFrom extends string = string,
    const TTo extends string | undefined = undefined,
    const TMaskFrom extends string = TFrom,
    const TMaskTo extends string = "",
  >(
    props: ButtonAsLinkProps<TRouter, TFrom, TTo, TMaskFrom, TMaskTo>,
  ): ReactElement;
  (props: ButtonAsButtonProps): ReactElement;
};

const ButtonImpl = (props: ButtonAsButtonProps | ButtonAsLinkProps) => {
  if (props.as !== undefined) {
    const { as: _as, className, ...linkProps } = props;
    return <Link {...linkProps} className={clsx(styles.button, className)} />;
  }

  const { as: _as, className, children, ...buttonProps } = props;
  return (
    <AriaButton {...buttonProps} className={clsx(styles.button, className)}>
      {composeRenderProps(children, (children, { isPending }) =>
        isPending ? (
          <ProgressBar isIndeterminate aria-label="処理中" className={styles.spinner}>
            <Spinner aria-hidden />
          </ProgressBar>
        ) : (
          children
        ),
      )}
    </AriaButton>
  );
};

export const Button = ButtonImpl as ButtonComponent;
