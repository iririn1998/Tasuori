import { useId, useState } from "react";
import { PlusIcon } from "lucide-react";
import type { Task } from "@/schema/taskSchema.ts";
import { Button } from "@/ui/Button/index.tsx";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { formatDisplayId } from "@/utils/formatDisplayId.ts";
import { useTaskLink } from "../../hooks/useTaskLink.ts";
import { AddChildTaskForm } from "../AddChildTaskForm/index.tsx";
import styles from "./index.module.css";

type ChildTasksProps = {
  workspaceId: string;
  tasks: Task[];
  idPrefix: string;
  canAdd: boolean;
  isDisabled: boolean;
  onAdd: (title: string) => void;
};

export const ChildTasks = ({
  workspaceId,
  tasks,
  idPrefix,
  canAdd,
  isDisabled,
  onAdd,
}: ChildTasksProps) => {
  const headingId = useId();
  const taskLink = useTaskLink(workspaceId);
  const [formState, setFormState] = useState<"initial" | "open" | "closed">("initial");

  return (
    <section aria-labelledby={headingId} className={styles["child-tasks"]}>
      <h2 id={headingId} className={styles.heading}>
        子タスク
      </h2>
      {tasks.length > 0 && (
        <ul className={styles.list}>
          {tasks.map(({ id, displayId, title }) => (
            <li key={id} className={styles.item}>
              <span className={styles.id}>{formatDisplayId(displayId, idPrefix)}</span>
              <TextLink {...taskLink(id)}>{title}</TextLink>
            </li>
          ))}
        </ul>
      )}
      {canAdd &&
        (formState === "open" ? (
          <AddChildTaskForm
            isDisabled={isDisabled}
            onAdd={onAdd}
            onClose={() => setFormState("closed")}
          />
        ) : (
          <div className={styles.action}>
            <Button
              variant="secondary"
              autoFocus={formState === "closed"}
              isDisabled={isDisabled}
              onPress={() => setFormState("open")}
              className={styles.add}
            >
              <PlusIcon aria-hidden className={styles.icon} />
              子タスクを追加
            </Button>
          </div>
        ))}
    </section>
  );
};
