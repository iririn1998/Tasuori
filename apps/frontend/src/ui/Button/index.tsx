import { clsx } from "clsx";
import type { ComponentPropsWithRef, ElementType } from "react";
import { DefaultButton } from "./DefaultButton/index.tsx";
import styles from "./index.module.css";

type ButtonProps<T extends ElementType> = Omit<
  ComponentPropsWithRef<T>,
  "as" | "className" | "style" | "variant"
> & {
  as?: T;
  className?: string;
  variant?: "primary" | "secondary" | "tertiary";
};

export const Button = <T extends ElementType = typeof DefaultButton>({
  as,
  className,
  variant = "primary",
  ...props
}: ButtonProps<T>) => {
  const Component: ElementType = as ?? DefaultButton;
  return (
    <Component {...props} data-variant={variant} className={clsx(styles["ui-button"], className)} />
  );
};
