import type { ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { Button, Cell as AriaCell, type CellProps as AriaCellProps } from "react-aria-components";
import styles from "./index.module.css";

type CellProps = Omit<AriaCellProps, "children" | "className" | "style"> & {
  children?: ReactNode;
};

export const Cell = ({ children, ...props }: CellProps) => {
  return (
    <AriaCell {...props}>
      {({ isTreeColumn, hasChildItems, isExpanded }) =>
        isTreeColumn ? (
          <div data-expanded={isExpanded || undefined} className={styles["tree-cell"]}>
            {hasChildItems ? (
              <Button slot="chevron" className={styles.toggle}>
                <ChevronRightIcon aria-hidden className={styles.icon} />
              </Button>
            ) : (
              <span className={styles.toggle} />
            )}
            {children}
          </div>
        ) : (
          children
        )
      }
    </AriaCell>
  );
};
