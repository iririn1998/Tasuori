import { uniq } from "es-toolkit";
import { taskPrioritySchema, taskStatusSchema, type Task } from "@/schema/taskSchema.ts";
import type { Member, Tag } from "@/types/workspace.ts";
import { Select, type SelectItem } from "@/ui/Select/index.tsx";
import type { ChangeTaskListQuery } from "../../hooks/useTaskListQuery.ts";
import { UNSET, type TaskListQuery } from "../../schema/taskListQuerySchema.ts";
import { priorityLabels, statusLabels } from "@/utils/taskLabels.ts";
import styles from "./index.module.css";

type TaskFiltersProps = {
  query: TaskListQuery;
  onChange: ChangeTaskListQuery;
  tasks: Task[];
  members: Member[];
  tags: Tag[];
  hasAssigneeFilter: boolean;
};

const statusItems = taskStatusSchema.options.map((id) => ({ id, label: statusLabels[id] }));
const priorityItems = taskPrioritySchema.options.map((id) => ({ id, label: priorityLabels[id] }));
const dueItems: SelectItem<TaskListQuery["due"][number]>[] = [
  { id: "overdue", label: "期限切れ" },
  { id: "today", label: "今日期限" },
  { id: UNSET, label: "未設定" },
];

const createEstimateItems = (tasks: Task[]) => [
  ...uniq(tasks.flatMap(({ estimate }) => estimate ?? []))
    .toSorted((a, b) => a - b)
    .map((estimate) => ({ id: String(estimate), label: `${estimate}人日` })),
  { id: UNSET, label: "未設定" },
];

export const TaskFilters = ({
  query,
  onChange,
  tasks,
  members,
  tags,
  hasAssigneeFilter,
}: TaskFiltersProps) => {
  const commonProps = { selectionMode: "multiple", placeholder: "すべて" } as const;

  return (
    <div role="group" aria-label="絞り込み" className={styles["task-filters"]}>
      {hasAssigneeFilter && (
        <Select
          {...commonProps}
          label="担当者"
          items={[
            ...members.map(({ id, name }) => ({ id, label: name })),
            { id: UNSET, label: "未割当" },
          ]}
          value={query.assignee}
          onChange={(assignee) => onChange({ assignee })}
        />
      )}
      <Select
        {...commonProps}
        label="状態"
        items={statusItems}
        value={query.status}
        onChange={(status) => onChange({ status })}
      />
      <Select
        {...commonProps}
        label="タグ"
        items={tags.map(({ id, name, color }) => ({ id, label: name, color }))}
        value={query.tag}
        onChange={(tag) => onChange({ tag })}
      />
      <Select
        {...commonProps}
        label="期限"
        items={dueItems}
        value={query.due}
        onChange={(due) => onChange({ due })}
      />
      <Select
        {...commonProps}
        label="優先度"
        items={priorityItems}
        value={query.priority}
        onChange={(priority) => onChange({ priority })}
      />
      <Select
        {...commonProps}
        label="工数"
        items={createEstimateItems(tasks)}
        value={query.estimate}
        onChange={(estimate) => onChange({ estimate })}
      />
    </div>
  );
};
