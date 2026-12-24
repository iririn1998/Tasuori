import type { ComponentProps, RefAttributes } from "react";
import { flushSync } from "react-dom";
import {
  Table as AriaTable,
  TableBody,
  type TableProps as AriaTableProps,
} from "react-aria-components";
import { Cell } from "./Cell/index.tsx";
import { Column } from "./Column/index.tsx";
import { GroupRow } from "./GroupRow/index.tsx";
import { Header } from "./Header/index.tsx";
import { Row } from "./Row/index.tsx";
import { ExpansionContext } from "./context.ts";
import { useExpandedKeys } from "./hooks/useExpandedKeys.ts";
import styles from "./index.module.css";

type TableProps = Omit<AriaTableProps, "className" | "render" | "style"> &
  RefAttributes<HTMLDivElement | HTMLTableElement>;

export const Table = ({
  expandedKeys,
  defaultExpandedKeys,
  onExpandedChange,
  ...props
}: TableProps) => {
  const { renderedKeys, changeRenderedKeys, phases, finishPhase, finishClosing } = useExpandedKeys({
    expandedKeys,
    defaultExpandedKeys,
    onExpandedChange,
  });

  return (
    <ExpansionContext value={{ phases, finishPhase }}>
      <AriaTable
        {...props}
        expandedKeys={renderedKeys}
        onExpandedChange={changeRenderedKeys}
        render={(domProps) => {
          const tableProps = domProps as ComponentProps<"table">;
          return (
            <table
              {...tableProps}
              onKeyDownCapture={(event) => {
                // 閉じる途中の行が残っていると、その行へ移動したり開き直したりするため、先に消す
                flushSync(finishClosing);
                tableProps.onKeyDownCapture?.(event);
              }}
            />
          );
        }}
        className={styles["ui-table"]}
      />
    </ExpansionContext>
  );
};

Table.Header = Header;
Table.Column = Column;
Table.Body = TableBody;
Table.Row = Row;
Table.GroupRow = GroupRow;
Table.Cell = Cell;
