import type { ReactNode } from "react";
import {
  Cell,
  Row as AriaRow,
  useTableOptions,
  type RowProps as AriaRowProps,
} from "react-aria-components";
import { Checkbox } from "@/ui/Checkbox/index.tsx";

type RowProps = Omit<AriaRowProps<object>, "children" | "className" | "columns" | "style"> & {
  children: ReactNode;
};

export const Row = ({ children, ...props }: RowProps) => {
  const { selectionMode } = useTableOptions();

  return (
    <AriaRow {...props}>
      {selectionMode === "multiple" && (
        <Cell>
          <Checkbox slot="selection" />
        </Cell>
      )}
      {children}
    </AriaRow>
  );
};
