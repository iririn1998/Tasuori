import type { ReactNode } from "react";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { Column as AriaColumn, type ColumnProps as AriaColumnProps } from "react-aria-components";
import styles from "./index.module.css";

type ColumnProps = Omit<
  AriaColumnProps,
  "children" | "className" | "style" | "width" | "defaultWidth" | "minWidth" | "maxWidth"
> & {
  children?: ReactNode;
  size?: "xsmall" | "small";
};

const sortIcons = { ascending: ArrowUpIcon, descending: ArrowDownIcon };

export const Column = ({ children, size, ...props }: ColumnProps) => {
  return (
    <AriaColumn {...props} data-size={size} className={styles["table-column"]}>
      {({ allowsSorting, sortDirection }) => {
        if (!allowsSorting) {
          return children;
        }
        const Icon = sortDirection ? sortIcons[sortDirection] : ArrowUpDownIcon;
        return (
          <span className={styles.label}>
            {children}
            <Icon aria-hidden className={styles.icon} />
          </span>
        );
      }}
    </AriaColumn>
  );
};
