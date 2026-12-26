import { CheckIcon, type LucideIcon } from "lucide-react";
import { MenuItem, type MenuItemProps } from "react-aria-components";
import styles from "./index.module.css";

type ItemProps = Omit<MenuItemProps, "children" | "className" | "style" | "textValue"> & {
  children: string;
  icon?: LucideIcon;
};

// 選べる項目（Menu.Section の selectionMode）では、選んでいるものに印を付ける
export const Item = ({ children, icon: Icon, ...props }: ItemProps) => {
  return (
    <MenuItem {...props} textValue={children} className={styles["menu-item"]}>
      {({ selectionMode }) => (
        <>
          {selectionMode !== "none" && <CheckIcon aria-hidden className={styles.check} />}
          {Icon && <Icon aria-hidden className={styles.icon} />}
          <span className={styles.label}>{children}</span>
        </>
      )}
    </MenuItem>
  );
};
