import type { ReactNode } from "react";
import { Column, TableHeader, useTableOptions } from "react-aria-components";
import { Checkbox } from "@/ui/Checkbox/index.tsx";

type HeaderProps = {
  children: ReactNode;
};

export const Header = ({ children }: HeaderProps) => {
  const { selectionMode } = useTableOptions();

  return (
    <TableHeader>
      {selectionMode === "multiple" && (
        <Column>
          <Checkbox slot="selection" />
        </Column>
      )}
      {children}
    </TableHeader>
  );
};
