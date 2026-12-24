import type { ReactNode } from "react";
import { Cell as AriaCell, type CellProps as AriaCellProps } from "react-aria-components";
import { CellContent } from "./CellContent/index.tsx";

type CellProps = Omit<AriaCellProps, "children" | "className" | "style"> & {
  children?: ReactNode;
};

export const Cell = ({ children, ...props }: CellProps) => {
  return (
    <AriaCell {...props}>
      {({ id, isTreeColumn, hasChildItems, isExpanded }) => (
        <CellContent
          cellKey={id}
          isTreeColumn={isTreeColumn}
          hasChildItems={hasChildItems}
          isExpanded={isExpanded}
        >
          {children}
        </CellContent>
      )}
    </AriaCell>
  );
};
