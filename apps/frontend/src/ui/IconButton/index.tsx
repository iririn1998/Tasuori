import type { ComponentType, SVGProps } from "react";
import { Button, type ButtonProps } from "react-aria-components";
import styles from "./index.module.css";

type IconButtonProps = Omit<ButtonProps, "children" | "className" | "style"> & {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  size?: "small" | "medium" | "large";
};

export const IconButton = ({ icon: Icon, size = "medium", ...props }: IconButtonProps) => {
  return (
    <Button {...props} data-size={size} className={styles.iconButton}>
      <Icon aria-hidden className={styles.icon} />
    </Button>
  );
};
