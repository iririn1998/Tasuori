import type { ReactNode } from "react";
import { Dialog, DialogTrigger, Popover as AriaPopover } from "react-aria-components";
import styles from "./index.module.css";

type PopoverProps = {
  trigger: ReactNode;
  children: ReactNode;
};

export const Popover = ({ trigger, children }: PopoverProps) => {
  return (
    <DialogTrigger>
      {trigger}
      <AriaPopover placement="bottom start" className={styles["ui-popover"]}>
        <Dialog className={styles.dialog}>{children}</Dialog>
      </AriaPopover>
    </DialogTrigger>
  );
};
