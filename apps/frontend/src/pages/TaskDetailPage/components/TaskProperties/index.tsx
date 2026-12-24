import { intersection } from "es-toolkit";
import {
  taskPrioritySchema,
  taskStatusSchema,
  type Task,
  type TaskChanges,
} from "@/schema/taskSchema.ts";
import type { Member, Tag } from "@/types/workspace.ts";
import { DatePicker } from "@/ui/DatePicker/index.tsx";
import { Select } from "@/ui/Select/index.tsx";
import { priorityLabels, statusLabels } from "@/utils/taskLabels.ts";
import { EstimateField } from "../EstimateField/index.tsx";
import styles from "./index.module.css";

type TaskPropertiesProps = {
  task: Task;
  members: Member[];
  tags: Tag[];
  today: string;
  onChange: (changes: TaskChanges) => void;
};

const UNASSIGNED = "unassigned";

const statusItems = taskStatusSchema.options.map((id) => ({ id, label: statusLabels[id] }));
const priorityItems = taskPrioritySchema.options.map((id) => ({ id, label: priorityLabels[id] }));

export const TaskProperties = ({ task, members, tags, today, onChange }: TaskPropertiesProps) => {
  const { status, priority, assigneeId, dueDate, estimate, tagIds } = task;
  const assignee = members.find(({ id }) => id === assigneeId);

  return (
    <div className={styles["task-properties"]}>
      <Select
        label="ステータス"
        labelPosition="top"
        items={statusItems}
        value={status}
        onChange={(status) => onChange({ status })}
      />
      <Select
        label="優先度"
        labelPosition="top"
        items={priorityItems}
        value={priority}
        onChange={(priority) => onChange({ priority })}
      />
      <Select
        label="担当者"
        labelPosition="top"
        items={[
          { id: UNASSIGNED, label: "未割当" },
          ...members.map(({ id, name }) => ({ id, label: name })),
        ]}
        value={assignee?.id ?? UNASSIGNED}
        onChange={(id) => onChange({ assigneeId: id === UNASSIGNED ? null : id })}
      />
      <DatePicker
        label="期限"
        value={dueDate}
        warning={dueDate !== null && dueDate < today ? "期限切れ" : undefined}
        onChange={(dueDate) => onChange({ dueDate })}
      />
      <EstimateField estimate={estimate} onSave={(estimate) => onChange({ estimate })} />
      <Select
        label="タグ"
        labelPosition="top"
        selectionMode="multiple"
        placeholder="なし"
        items={tags.map(({ id, name, color }) => ({ id, label: name, color }))}
        value={intersection(
          tagIds,
          tags.map(({ id }) => id),
        )}
        onChange={(tagIds) => onChange({ tagIds })}
      />
    </div>
  );
};
