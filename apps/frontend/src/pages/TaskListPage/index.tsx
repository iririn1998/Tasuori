import { useRef } from "react";
import { useUser } from "@clerk/react";
import { useToday } from "@/hooks/useToday.ts";
import type { TaskActions, TaskSyncStatus, Workspace } from "@/types/workspace.ts";
import { AppliedFilters } from "./components/AppliedFilters/index.tsx";
import { CreateTaskDialog } from "./components/CreateTaskDialog/index.tsx";
import { TaskTable } from "./components/TaskTable/index.tsx";
import { TaskToolbar } from "./components/TaskToolbar/index.tsx";
import { createFilterFields } from "./createFilterFields.ts";
import { filterTasks } from "./filterTasks.ts";
import { getNextSort } from "./getNextSort.ts";
import { useListShortcuts } from "./hooks/useListShortcuts.ts";
import { useOpenTask } from "./hooks/useOpenTask.ts";
import { useTaskListQuery } from "./hooks/useTaskListQuery.ts";
import { sortTasks } from "./sortTasks.ts";
import styles from "./index.module.css";

const headings = { all: "全タスク", mine: "マイタスク" };
const paths = { all: "/teams/$workspaceId/tasks", mine: "/teams/$workspaceId/my-tasks" } as const;

type TaskListPageProps = {
  scope: keyof typeof headings;
  workspace: Workspace;
  actions: TaskActions;
  syncStatus: TaskSyncStatus;
};

export const TaskListPage = ({ scope, workspace, actions, syncStatus }: TaskListPageProps) => {
  const { user } = useUser();
  const { query, changeQuery } = useTaskListQuery();
  const today = useToday();
  const tableRef = useRef<HTMLTableElement>(null);
  useListShortcuts(tableRef);
  const { collapsedIds, setCollapsedIds, restoreFocus, openTask } = useOpenTask(
    paths[scope],
    workspace.id,
  );

  const { idPrefix, members } = workspace;
  const tasks =
    scope === "mine"
      ? workspace.tasks.filter((task) => task.assigneeId === user?.id)
      : workspace.tasks;
  const filterFields = createFilterFields({
    query,
    tasks,
    members,
    hasAssigneeFilter: scope === "all",
  });

  return (
    <div className={styles["task-list-page"]}>
      <div className={styles.header}>
        <h1 className={styles.heading}>{headings[scope]}</h1>
        {/* 作ったタスクは未割当で、マイタスクには出ないため、全タスクでだけ作れるようにする */}
        {scope === "all" && (
          <CreateTaskDialog
            isDisabled={syncStatus.isReadOnly}
            onCreate={(title) => actions.addTask({ title, parentTaskId: null })}
          />
        )}
      </div>
      <TaskToolbar query={query} onChange={changeQuery} filterFields={filterFields} />
      <AppliedFilters query={query} onChange={changeQuery} fields={filterFields} />
      <TaskTable
        aria-label={headings[scope]}
        tasks={sortTasks(filterTasks(tasks, query, today), query, members)}
        sort={query.sort}
        reverse={query.reverse}
        onSort={(sort) => changeQuery(getNextSort(query, sort))}
        idPrefix={idPrefix}
        members={members}
        today={today}
        syncStatus={syncStatus}
        emptyMessage={
          tasks.length > 0 ? "条件に一致するタスクはありません。" : "タスクはありません。"
        }
        collapsedIds={collapsedIds}
        onCollapsedChange={setCollapsedIds}
        onOpenTask={openTask}
        tableRef={tableRef}
        bodyRef={restoreFocus}
      />
    </div>
  );
};
