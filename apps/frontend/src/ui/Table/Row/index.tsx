import type { ReactNode } from "react";
import {
  Row as AriaRow,
  useTableOptions,
  type RowProps as AriaRowProps,
} from "react-aria-components";
import { Checkbox } from "@/ui/Checkbox/index.tsx";
import { Cell } from "../Cell/index.tsx";

type RowProps = Omit<
  AriaRowProps<object>,
  "children" | "className" | "columns" | "onClickCapture" | "style"
> & {
  children: ReactNode;
};

const isTextSelected = (target: EventTarget) => {
  const selection = getSelection();
  return (
    target instanceof Node &&
    selection !== null &&
    !selection.isCollapsed &&
    selection.containsNode(target, true)
  );
};

export const Row = ({ children, ...props }: RowProps) => {
  const { selectionMode } = useTableOptions();

  return (
    <AriaRow
      {...props}
      onClickCapture={(event) => {
        // 文字を範囲選択して指を離したときは、行のクリックとして扱わない
        if (isTextSelected(event.target)) {
          event.stopPropagation();
        }
      }}
    >
      {selectionMode === "multiple" && (
        <Cell>
          <Checkbox slot="selection" />
        </Cell>
      )}
      {children}
    </AriaRow>
  );
};
