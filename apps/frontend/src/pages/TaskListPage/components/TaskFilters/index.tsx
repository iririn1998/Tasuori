import { without } from "es-toolkit";
import { ListFilterIcon } from "lucide-react";
import { Button } from "@/ui/Button/index.tsx";
import { Popover } from "@/ui/Popover/index.tsx";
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

const ALL = "all";

export const TaskFilters = ({ query, onChange, fields }: TaskFiltersProps) => {
  return (
    <Popover
      trigger={
        <Button variant="secondary">
          <ListFilterIcon aria-hidden className={styles["filter-icon"]} />
          絞り込み
        </Button>
      }
    >
      <div className={styles["task-filters"]}>
        {fields.map(({ key, label, items }) => (
          <Select
            key={key}
            label={label}
            labelPosition="top"
            selectionMode="multiple"
            items={[{ id: ALL, label: "すべて" }, ...items]}
            value={query[key].length > 0 ? query[key] : [ALL]}
            onChange={(value) => {
              const isAllSelected = query[key].length > 0 && value.includes(ALL);
              onChange({ [key]: isAllSelected ? [] : without(value, ALL) });
            }}
          />
        ))}
      </div>
    </Popover>
  );
};
