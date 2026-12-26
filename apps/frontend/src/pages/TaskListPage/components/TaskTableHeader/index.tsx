import { Table } from "@/ui/Table/index.tsx";

export const TaskTableHeader = () => {
  return (
    <Table.Header>
      <Table.Column size="xsmall">状態</Table.Column>
      <Table.Column size="small">ID</Table.Column>
      <Table.Column id="title" isRowHeader>
        タスク名
      </Table.Column>
      <Table.Column id="priority" size="small" allowsSorting>
        優先度
      </Table.Column>
      <Table.Column size="xsmall">担当</Table.Column>
      <Table.Column id="dueDate" size="small" allowsSorting>
        期限
      </Table.Column>
      <Table.Column id="estimate" size="small" allowsSorting>
        工数
      </Table.Column>
    </Table.Header>
  );
};
