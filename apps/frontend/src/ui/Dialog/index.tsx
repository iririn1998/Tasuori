import type { ReactNode } from "react";
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import styles from "./index.module.css";

type DialogProps = {
  title: string;
  role?: "dialog" | "alertdialog";
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
};

export const Dialog = ({ title, role, isOpen, onOpenChange, children }: DialogProps) => {
  return (
    <ModalOverlay
      isDismissable
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      className={styles["dialog-overlay"]}
    >
      <Modal className={styles.modal}>
        <AriaDialog role={role} className={styles["ui-dialog"]}>
          <Heading slot="title" className={styles.title}>
            {title}
          </Heading>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
};
