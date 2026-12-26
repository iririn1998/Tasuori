import type { ReactNode } from "react";
import { ChevronsUpDownIcon } from "lucide-react";
import { Button, type ButtonProps } from "react-aria-components";
import styles from "./index.module.css";

type TriggerProps = Omit<ButtonProps, "children" | "className" | "style"> & {
  children: ReactNode;
};

export const Trigger = ({ children, ...props }: TriggerProps) => {
  return (
    <Button {...props} className={styles["menu-trigger"]}>
      <span className={styles.label}>{children}</span>
      <ChevronsUpDownIcon aria-hidden className={styles.icon} />
    </Button>
  );
};
