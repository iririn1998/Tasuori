import type { Ref, RefObject } from "react";
import { difference } from "es-toolkit";
import type { Key } from "react-aria-components";
import type { Task } from "@/schema/taskSchema.ts";
import type { Member, TaskSyncStatus } from "@/types/workspace.ts";
import { Table } from "@/ui/Table/index.tsx";
import { buildTaskTree } from "../../buildTaskTree.ts";
import type { TaskListQuery, TaskSort } from "../../schema/taskListQuerySchema.ts";
import { TaskRow } from "../TaskRow/index.tsx";
import { TaskTableHeader } from "../TaskTableHeader/index.tsx";

type TaskTableProps = Pick<TaskListQuery, "sort" | "reverse"> & {
  "aria-label": string;
  tasks: Task[];
  onSort: (sort: TaskSort) => void;
  idPrefix: string;
  members: Member[];
  today: string;
  syncStatus: TaskSyncStatus;
  emptyMessage: string;
  collapsedIds: string[];
  onCollapsedChange: (collapsedIds: string[]) => void;
  onOpenTask: (taskId: string) => void;
  tableRef: RefObject<HTMLTableElement | null>;
  bodyRef: Ref<HTMLTableSectionElement>;
};

export const TaskTable = ({
  tasks,
  sort,
  reverse,
  onSort,
  emptyMessage,
  collapsedIds,
  onCollapsedChange,
  onOpenTask,
  tableRef,
  bodyRef,
  "aria-label": ariaLabel,
  ...rowProps
}: TaskTableProps) => {
  const visibleIds = tasks.map((task) => task.id);

  const changeExpandedIds = (expandedIds: Set<Key>) => {
    onCollapsedChange([
      ...difference(collapsedIds, visibleIds),
      ...visibleIds.filter((id) => !expandedIds.has(id)),
    ]);
  };

  return (
    <Table
      ref={tableRef}
      aria-label={ariaLabel}
      treeColumn="title"
      expandedKeys={difference(visibleIds, collapsedIds)}
      onExpandedChange={changeExpandedIds}
      sortDescriptor={{ column: sort, direction: reverse ? "descending" : "ascending" }}
      onSortChange={({ column }) => onSort(column as TaskSort)}
      onRowAction={(key) => onOpenTask(String(key))}
    >
      <TaskTableHeader />
      <Table.Body ref={bodyRef} renderEmptyState={() => emptyMessage}>
        {buildTaskTree(tasks).map((node) => (
          <TaskRow key={node.task.id} node={node} {...rowProps} />
        ))}
      </Table.Body>
    </Table>
  );
};
