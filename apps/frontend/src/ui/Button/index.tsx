import { clsx } from "clsx";
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from "react-aria-components";
import styles from "./Button.module.css";

type ButtonProps = Omit<AriaButtonProps, "className" | "style"> & {
  className?: string;
};

export const Button = ({ className, ...props }: ButtonProps) => {
  return <AriaButton {...props} className={clsx(styles.button, className)} />;
};
