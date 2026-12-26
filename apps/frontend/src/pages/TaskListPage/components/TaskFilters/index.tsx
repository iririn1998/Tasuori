import { Select } from "@/ui/Select/index.tsx";
import type { FilterField } from "../../createFilterFields.ts";
import type { ChangeTaskListQuery } from "../../hooks/useTaskListQuery.ts";
import type { TaskListQuery } from "../../schema/taskListQuerySchema.ts";
import styles from "./index.module.css";

type TaskFiltersProps = {
  query: TaskListQuery;
  onChange: ChangeTaskListQuery;
  fields: FilterField[];
};

export const TaskFilters = ({ query, onChange, fields }: TaskFiltersProps) => {
  return (
    <div role="group" aria-label="絞り込み" className={styles["task-filters"]}>
      {fields.map(({ key, label, items }) => (
        <Select
          key={key}
          label={label}
          selectionMode="multiple"
          placeholder="すべて"
          items={items}
          value={query[key]}
          onChange={(value) => onChange({ [key]: value })}
        />
      ))}
    </div>
  );
};
