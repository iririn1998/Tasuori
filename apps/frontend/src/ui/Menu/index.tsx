import type { ReactNode } from "react";
import {
  Menu as AriaMenu,
  MenuSection,
  MenuTrigger,
  Popover,
  type MenuProps as AriaMenuProps,
} from "react-aria-components";
import { Item } from "./Item/index.tsx";
import { Separator } from "./Separator/index.tsx";
import { Trigger } from "./Trigger/index.tsx";
import styles from "./index.module.css";

type MenuProps = Omit<AriaMenuProps<object>, "children" | "className" | "style"> & {
  // Menu.Trigger を渡す
  trigger: ReactNode;
  onOpenChange?: (isOpen: boolean) => void;
  children: ReactNode;
};

export const Menu = ({ trigger, onOpenChange, children, ...props }: MenuProps) => {
  return (
    <MenuTrigger onOpenChange={onOpenChange}>
      {trigger}
      <Popover placement="bottom start" className={styles["menu-popover"]}>
        <AriaMenu {...props} className={styles.list}>
          {children}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
};

Menu.Trigger = Trigger;
Menu.Section = MenuSection;
Menu.Item = Item;
Menu.Separator = Separator;
