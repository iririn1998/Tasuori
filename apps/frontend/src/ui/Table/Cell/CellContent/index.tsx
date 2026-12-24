import type { ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { Button, type CellRenderProps } from "react-aria-components";
import { useRowExpansion } from "../../hooks/useRowExpansion.ts";
import styles from "./index.module.css";

type CellContentProps = Pick<CellRenderProps, "isTreeColumn" | "hasChildItems" | "isExpanded"> & {
  cellKey: CellRenderProps["id"];
  children: ReactNode;
};

export const CellContent = ({
  cellKey,
  isTreeColumn,
  hasChildItems,
  isExpanded,
  children,
}: CellContentProps) => {
  const { isTree, isClosing, phase, finishPhase } = useRowExpansion(cellKey);

  if (!isTree) {
    return children;
  }

  return (
    <div
      data-phase={phase}
      onTransitionEnd={(event) => {
        if (event.propertyName === "grid-template-rows") {
          finishPhase();
        }
      }}
      className={styles["cell-content"]}
    >
      {isTreeColumn ? (
        <div
          data-expanded={(isExpanded && !isClosing) || undefined}
          className={styles["tree-cell"]}
        >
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
        <div className={styles["plain-cell"]}>{children}</div>
      )}
    </div>
  );
};
