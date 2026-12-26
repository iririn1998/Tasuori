import type { Ref, RefObject } from "react";
import { difference } from "es-toolkit";
import type { Key } from "react-aria-components";
import { taskStatusSchema, type Task } from "@/schema/taskSchema.ts";
import type { Member } from "@/types/workspace.ts";
import { Table } from "@/ui/Table/index.tsx";
import { buildTaskTree } from "../../buildTaskTree.ts";
import type { TaskListQuery, TaskSort } from "../../schema/taskListQuerySchema.ts";
import { createSortDescriptor } from "../../sortTasks.ts";
import { StatusHeading } from "../StatusHeading/index.tsx";
import { TaskRow } from "../TaskRow/index.tsx";
import { TaskTableHeader } from "../TaskTableHeader/index.tsx";

type TaskTableProps = Pick<TaskListQuery, "layout" | "groupByStatus" | "sort" | "reverse"> & {
  "aria-label": string;
  tasks: Task[];
  onSort: (sort: TaskSort) => void;
  idPrefix: string;
  members: Member[];
  today: string;
  emptyMessage: string;
  collapsedIds: string[];
  onCollapsedChange: (collapsedIds: string[]) => void;
  onOpenTask: (taskId: string) => void;
  tableRef: RefObject<HTMLTableElement | null>;
  bodyRef: Ref<HTMLTableSectionElement>;
};

const COLUMN_COUNT = 7;

export const TaskTable = ({
  tasks,
  layout,
  groupByStatus,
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
  const isTree = layout === "tree";

  const changeExpandedIds = (expandedIds: Set<Key>) => {
    onCollapsedChange([
      ...difference(collapsedIds, visibleIds),
      ...visibleIds.filter((id) => !expandedIds.has(id)),
    ]);
  };

  const renderRows = (rowTasks: Task[]) => {
    const nodes = isTree
      ? buildTaskTree(rowTasks)
      : rowTasks.map((task) => ({ task, children: [] }));
    return nodes.map((node) => <TaskRow key={node.task.id} node={node} {...rowProps} />);
  };

  const renderGroups = () => {
    const statuses = taskStatusSchema.options;
    const isStatusReversed = sort === "status" && reverse;
    return (isStatusReversed ? statuses.toReversed() : statuses).map((status) => {
      const groupTasks = tasks.filter((task) => task.status === status);
      return (
        groupTasks.length > 0 && [
          <Table.GroupRow key={status} id={status} colSpan={COLUMN_COUNT}>
            <StatusHeading status={status} count={groupTasks.length} />
          </Table.GroupRow>,
          ...renderRows(groupTasks),
        ]
      );
    });
  };

  return (
    <Table
      key={layout}
      ref={tableRef}
      aria-label={ariaLabel}
      treeColumn={isTree ? "title" : undefined}
      expandedKeys={difference(visibleIds, collapsedIds)}
      onExpandedChange={changeExpandedIds}
      sortDescriptor={createSortDescriptor({ sort, reverse })}
      onSortChange={({ column }) => onSort(column as TaskSort)}
      onRowAction={(key) => onOpenTask(String(key))}
    >
      <TaskTableHeader />
      <Table.Body ref={bodyRef} renderEmptyState={() => emptyMessage}>
        {groupByStatus ? renderGroups() : renderRows(tasks)}
      </Table.Body>
    </Table>
  );
};
