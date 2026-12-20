import type { ComponentType, SVGProps } from "react";
import { Button, ProgressBar, type ButtonProps } from "react-aria-components";
import Spinner from "@/assets/spinner.svg?react";
import styles from "./index.module.css";

type IconButtonProps = Omit<ButtonProps, "children" | "className" | "style"> & {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  size?: "small" | "medium" | "large";
  variant?: "primary" | "secondary" | "tertiary";
};

export const IconButton = ({
  icon: Icon,
  size = "medium",
  variant = "primary",
  ...props
}: IconButtonProps) => {
  return (
    <Button {...props} data-size={size} data-variant={variant} className={styles["icon-button"]}>
      {({ isPending }) =>
        isPending ? (
          <ProgressBar isIndeterminate aria-label="処理中" className={styles.icon}>
            <Spinner aria-hidden className={styles.spinner} />
          </ProgressBar>
        ) : (
          <Icon aria-hidden className={styles.icon} />
        )
      }
    </Button>
  );
};
