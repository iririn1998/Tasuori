import type { ReactNode } from "react";
import { Button } from "@/ui/Button/index.tsx";
import { Dialog } from "@/ui/Dialog/index.tsx";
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
    <Dialog title={title} role="alertdialog" isOpen={isOpen} onOpenChange={onOpenChange}>
      <div className={styles["confirm-dialog"]}>
        <div className={styles.description}>{children}</div>
        <div className={styles.actions}>
          <Button variant="secondary" autoFocus onPress={() => onOpenChange(false)}>
            キャンセル
          </Button>
          <Button onPress={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </Dialog>
  );
};
