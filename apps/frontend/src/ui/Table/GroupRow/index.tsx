import type { ReactNode } from "react";
import { Row as AriaRow, type Key } from "react-aria-components";
import { Cell } from "../Cell/index.tsx";

type GroupRowProps = {
  id: Key;
  colSpan: number;
  children: ReactNode;
};

export const GroupRow = ({ id, colSpan, children }: GroupRowProps) => {
  return (
    <AriaRow id={id} isDisabled data-group>
      <Cell colSpan={colSpan}>{children}</Cell>
    </AriaRow>
  );
};
