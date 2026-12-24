import {
  Table as AriaTable,
  TableBody,
  type TableProps as AriaTableProps,
} from "react-aria-components";
import { Cell } from "./Cell/index.tsx";
import { Column } from "./Column/index.tsx";
import { Header } from "./Header/index.tsx";
import { Row } from "./Row/index.tsx";
import styles from "./index.module.css";

type TableProps = Omit<AriaTableProps, "className" | "style">;

export const Table = (props: TableProps) => {
  return <AriaTable {...props} className={styles["ui-table"]} />;
};

Table.Header = Header;
Table.Column = Column;
Table.Body = TableBody;
Table.Row = Row;
Table.Cell = Cell;
