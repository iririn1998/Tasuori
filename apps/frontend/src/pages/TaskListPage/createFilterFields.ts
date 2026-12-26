import { uniq, without } from "es-toolkit";
import { taskPrioritySchema, taskStatusSchema, type Task } from "@/schema/taskSchema.ts";
import type { Member, Tag } from "@/types/workspace.ts";
import type { SelectItem } from "@/ui/Select/index.tsx";
import { priorityLabels, statusLabels } from "@/utils/taskLabels.ts";
import { UNSET, type TaskFilterKey, type TaskListQuery } from "./schema/taskListQuerySchema.ts";

export type FilterField = {
  key: TaskFilterKey;
  label: string;
  items: SelectItem[];
};

type FilterFieldsOptions = {
  query: TaskListQuery;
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

const createEstimateItems = (tasks: Task[], selected: string[]) => {
  const estimates = tasks.flatMap(({ estimate }) => (estimate === null ? [] : String(estimate)));
  // 選んだ後にその工数のタスクがなくなっても、選択を外せるように残す
  return [
    ...uniq([...estimates, ...without(selected, UNSET)])
      .toSorted((a, b) => Number(a) - Number(b))
      .map((id) => ({ id, label: `${id}人日` })),
    { id: UNSET, label: "未設定" },
  ];
};

export const createFilterFields = ({
  query,
  tasks,
  members,
  tags,
  hasAssigneeFilter,
}: FilterFieldsOptions): FilterField[] => {
  const assigneeField: FilterField = {
    key: "assignee",
    label: "担当者",
    items: [
      ...members.map(({ id, name }) => ({ id, label: name })),
      { id: UNSET, label: "未割当" },
    ],
  };

  return [
    ...(hasAssigneeFilter ? [assigneeField] : []),
    { key: "status", label: "状態", items: statusItems },
    {
      key: "tag",
      label: "タグ",
      items: tags.map(({ id, name, color }) => ({ id, label: name, color })),
    },
    { key: "due", label: "期限", items: dueItems },
    { key: "priority", label: "優先度", items: priorityItems },
    { key: "estimate", label: "工数", items: createEstimateItems(tasks, query.estimate) },
  ];
};
