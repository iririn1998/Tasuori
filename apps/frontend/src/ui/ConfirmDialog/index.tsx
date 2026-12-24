import type { ReactNode } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import styles from "./index.module.css";

type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => void;
};

export const ConfirmDialog = ({
  title,
  children,
  confirmLabel,
  isOpen,
  onOpenChange,
  onConfirm,
}: ConfirmDialogProps) => {
  return (
    <ModalOverlay
      isDismissable
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      className={styles["dialog-overlay"]}
    >
      <Modal className={styles.modal}>
        <Dialog role="alertdialog" className={styles["confirm-dialog"]}>
          <Heading slot="title" className={styles.title}>
            {title}
          </Heading>
          <div className={styles.description}>{children}</div>
          <div className={styles.actions}>
            <Button variant="secondary" autoFocus onPress={() => onOpenChange(false)}>
              キャンセル
            </Button>
            <Button onPress={onConfirm}>{confirmLabel}</Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
};
