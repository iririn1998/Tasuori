import { useState, type RefObject } from "react";
import { difference } from "es-toolkit";
import type { Key } from "react-aria-components";
import { taskStatusSchema, type Task } from "@/schema/taskSchema.ts";
import type { Member } from "@/types/workspace.ts";
import { Table } from "@/ui/Table/index.tsx";
import { buildTaskTree } from "../../buildTaskTree.ts";
import type { TaskListQuery } from "../../schema/taskListQuerySchema.ts";
import { statusLabels } from "@/utils/taskLabels.ts";
import { StatusIcon } from "../StatusIcon/index.tsx";
import { TaskRow } from "../TaskRow/index.tsx";
import styles from "./index.module.css";

type TaskTableProps = Pick<TaskListQuery, "layout" | "groupByStatus"> & {
  "aria-label": string;
  tasks: Task[];
  idPrefix: string;
  members: Member[];
  today: string;
  emptyMessage: string;
  tableRef: RefObject<HTMLTableElement | null>;
};

const COLUMN_COUNT = 7;

export const TaskTable = ({
  tasks,
  layout,
  groupByStatus,
  emptyMessage,
  tableRef,
  "aria-label": ariaLabel,
  ...rowProps
}: TaskTableProps) => {
  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);
  const visibleIds = tasks.map((task) => task.id);
  const isTree = layout === "tree";

  const changeExpandedIds = (expandedIds: Set<Key>) => {
    setCollapsedIds([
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

  const renderGroups = () =>
    taskStatusSchema.options.map((status) => {
      const groupTasks = tasks.filter((task) => task.status === status);
      return (
        groupTasks.length > 0 && [
          <Table.GroupRow key={status} id={status} colSpan={COLUMN_COUNT}>
            <span className={styles["status-heading"]}>
              <span aria-hidden>
                <StatusIcon status={status} />
              </span>
              {statusLabels[status]}
              <span className={styles.count}>{groupTasks.length}件</span>
            </span>
          </Table.GroupRow>,
          ...renderRows(groupTasks),
        ]
      );
    });

  return (
    <Table
      key={layout}
      ref={tableRef}
      aria-label={ariaLabel}
      treeColumn={isTree ? "title" : undefined}
      expandedKeys={difference(visibleIds, collapsedIds)}
      onExpandedChange={changeExpandedIds}
    >
      <Table.Header>
        <Table.Column size="xsmall">状態</Table.Column>
        <Table.Column size="small">ID</Table.Column>
        <Table.Column id="title" isRowHeader>
          タスク名
        </Table.Column>
        <Table.Column size="xsmall">優先度</Table.Column>
        <Table.Column size="xsmall">担当</Table.Column>
        <Table.Column size="small">期限</Table.Column>
        <Table.Column size="small">工数</Table.Column>
      </Table.Header>
      <Table.Body renderEmptyState={() => emptyMessage}>
        {groupByStatus ? renderGroups() : renderRows(tasks)}
      </Table.Body>
    </Table>
  );
};
