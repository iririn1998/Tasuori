import { clsx } from "clsx";
import type { ComponentType, SVGProps } from "react";
import { Button, type ButtonProps } from "react-aria-components";
import styles from "./index.module.css";

type IconButtonProps = Omit<ButtonProps, "children" | "className" | "style" | "aria-label"> & {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  size?: "small" | "medium" | "large";
  className?: string;
};

export const IconButton = ({
  icon: Icon,
  label,
  size = "medium",
  className,
  ...props
}: IconButtonProps) => {
  return (
    <Button
      {...props}
      aria-label={label}
      data-size={size}
      className={clsx(styles.iconButton, className)}
    >
      <Icon aria-hidden className={styles.icon} />
    </Button>
  );
};
