import { useState } from "react";
import { ListIcon, ListTreeIcon } from "lucide-react";
import { Checkbox } from "@/ui/Checkbox/index.tsx";
import { SearchField } from "@/ui/SearchField/index.tsx";
import { SegmentedControl } from "@/ui/SegmentedControl/index.tsx";
import { Select, type SelectItem } from "@/ui/Select/index.tsx";
import type { FilterField } from "../../createFilterFields.ts";
import type { ChangeTaskListQuery } from "../../hooks/useTaskListQuery.ts";
import type { TaskListQuery, TaskSort } from "../../schema/taskListQuerySchema.ts";
import { TaskFilters } from "../TaskFilters/index.tsx";
import styles from "./index.module.css";

type TaskToolbarProps = {
  query: TaskListQuery;
  onChange: ChangeTaskListQuery;
  filterFields: FilterField[];
};

const sortItems: SelectItem<TaskSort>[] = [
  { id: "manual", label: "手動順" },
  { id: "dueDate", label: "期限" },
  { id: "priority", label: "優先度" },
  { id: "estimate", label: "工数" },
  { id: "updatedAt", label: "更新日時" },
];

export const TaskToolbar = ({ query, onChange, filterFields }: TaskToolbarProps) => {
  // URL への反映を待つと日本語の変換が途切れるため、入力中は手元の値を表示する
  const [draftKeyword, setDraftKeyword] = useState<string | null>(null);

  return (
    <div className={styles["task-toolbar"]}>
      <div className={styles.search}>
        <SearchField
          aria-label="タスクを検索"
          placeholder="ID、タスク名、詳細を検索"
          value={draftKeyword ?? query.keyword}
          onFocus={() => setDraftKeyword(query.keyword)}
          onBlur={() => setDraftKeyword(null)}
          onChange={(keyword) => {
            setDraftKeyword(keyword);
            onChange({ keyword });
          }}
        />
      </div>
      <TaskFilters query={query} onChange={onChange} fields={filterFields} />
      <Checkbox
        isSelected={query.groupByStatus}
        onChange={(groupByStatus) => onChange({ groupByStatus })}
      >
        状態別に表示
      </Checkbox>
      <SegmentedControl
        aria-label="階層の表示"
        items={[
          { id: "tree", label: "ツリー", icon: ListTreeIcon },
          { id: "flat", label: "フラット", icon: ListIcon },
        ]}
        value={query.layout}
        onChange={(layout) => onChange({ layout })}
      />
      <Select
        label="並べ替え"
        items={sortItems}
        value={query.sort}
        onChange={(sort) => onChange({ sort })}
      />
    </div>
  );
};
