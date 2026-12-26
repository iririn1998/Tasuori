import { pick } from "es-toolkit";
import { ChipGroup } from "@/ui/ChipGroup/index.tsx";
import { TextButton } from "@/ui/TextButton/index.tsx";
import type { FilterField } from "../../createFilterFields.ts";
import type { ChangeTaskListQuery } from "../../hooks/useTaskListQuery.ts";
import { emptyFilters, type TaskListQuery } from "../../schema/taskListQuerySchema.ts";
import styles from "./index.module.css";

type AppliedFiltersProps = {
  query: TaskListQuery;
  onChange: ChangeTaskListQuery;
  fields: FilterField[];
};

const createLabel = ({ label, items }: FilterField, selected: string[]) => {
  // 選んだ後に消えた担当者やタグも、条件としては効いているため表示する
  const names = selected.map((id) => items.find((item) => item.id === id)?.label ?? "不明");
  return `${label}: ${names.join("、")}`;
};

export const AppliedFilters = ({ query, onChange, fields }: AppliedFiltersProps) => {
  const appliedFields = fields.filter(({ key }) => query[key].length > 0);
  if (appliedFields.length === 0) {
    return null;
  }

  return (
    <div className={styles["applied-filters"]}>
      <ChipGroup
        aria-label="適用中の絞り込み"
        items={appliedFields.map((field) => ({
          id: field.key,
          label: createLabel(field, query[field.key]),
        }))}
        onRemove={(key) => onChange(pick(emptyFilters, [key]))}
      />
      <TextButton onPress={() => onChange(emptyFilters)}>すべて解除</TextButton>
    </div>
  );
};
