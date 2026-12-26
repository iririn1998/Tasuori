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
            placeholder="すべて"
            items={items}
            value={query[key]}
            onChange={(value) => onChange({ [key]: value })}
          />
        ))}
      </div>
    </Popover>
  );
};
