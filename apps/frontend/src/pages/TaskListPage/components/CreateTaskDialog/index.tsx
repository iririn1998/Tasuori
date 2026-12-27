import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/ui/Button/index.tsx";
import { Dialog } from "@/ui/Dialog/index.tsx";
import { CreateTaskForm } from "../CreateTaskForm/index.tsx";
import styles from "./index.module.css";

type CreateTaskDialogProps = {
  isDisabled: boolean;
  onCreate: (title: string) => void;
};

export const CreateTaskDialog = ({ isDisabled, onCreate }: CreateTaskDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button isDisabled={isDisabled} onPress={() => setIsOpen(true)}>
        <PlusIcon aria-hidden className={styles["plus-icon"]} />
        タスクを作成
      </Button>
      <Dialog title="タスクを作成" isOpen={isOpen} onOpenChange={setIsOpen}>
        <CreateTaskForm
          isDisabled={isDisabled}
          onCreate={(title) => {
            onCreate(title);
            setIsOpen(false);
          }}
          onCancel={() => setIsOpen(false)}
        />
      </Dialog>
    </>
  );
};
