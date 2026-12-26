import { PencilIcon, Trash2Icon } from "lucide-react";
import { expect, fn, waitFor, within } from "storybook/test";
import { IconButton } from "@/ui/IconButton/index.tsx";
import preview from "../../../.storybook/preview.tsx";
import { Table } from "./index.tsx";

type Task = {
  id: string;
  title: string;
  dueDate?: string;
};

const renderTasks = (tasks: Task[]) => (
  <>
    <Table.Header>
      <Table.Column size="small">ID</Table.Column>
      <Table.Column isRowHeader>タスク名</Table.Column>
      <Table.Column size="small">期限</Table.Column>
    </Table.Header>
    <Table.Body items={tasks} renderEmptyState={() => "タスクはありません。"}>
      {({ id, title, dueDate }) => (
        <Table.Row>
          <Table.Cell>{id}</Table.Cell>
          <Table.Cell>{title}</Table.Cell>
          <Table.Cell>{dueDate}</Table.Cell>
        </Table.Row>
      )}
    </Table.Body>
  </>
);

const meta = preview.meta({
  component: Table,
  args: {
    "aria-label": "タスク",
    children: renderTasks([
      { id: "TSK-12", title: "ログイン機能の実装", dueDate: "12/20" },
      { id: "TSK-13", title: "ログイン画面の作成", dueDate: "12/18" },
      { id: "TSK-15", title: "テスト用データの準備" },
    ]),
  },
});

export const Default = meta.story({
  name: "複数選択でなければ、チェックボックスを出さない",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("grid", { name: "タスク" })).toBeVisible();
    await expect(canvas.queryByRole("checkbox")).not.toBeInTheDocument();
  },
});

export const RowAction = meta.story({
  name: "行をクリックするか、キーボードで選んで Enter を押すと、その行の操作を実行する",
  args: { onRowAction: fn() },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("rowheader", { name: "ログイン機能の実装" }));
    await expect(args.onRowAction).toHaveBeenLastCalledWith("TSK-12");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.onRowAction).toHaveBeenLastCalledWith("TSK-13");
  },
});

export const Sortable = meta.story({
  name: "並べ替えできる見出しは、クリックでもキーボードでも並べ替えを伝え、今の向きを示す",
  args: {
    sortDescriptor: { column: "dueDate", direction: "ascending" },
    onSortChange: fn(),
    children: (
      <>
        <Table.Header>
          <Table.Column isRowHeader>タスク名</Table.Column>
          <Table.Column id="priority" size="small" allowsSorting>
            優先度
          </Table.Column>
          <Table.Column id="dueDate" size="small" allowsSorting>
            期限
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row>
            <Table.Cell>ログイン機能の実装</Table.Cell>
            <Table.Cell>High</Table.Cell>
            <Table.Cell>12/20</Table.Cell>
          </Table.Row>
        </Table.Body>
      </>
    ),
  },
  play: async ({ args, canvas, userEvent }) => {
    const title = await canvas.findByRole("columnheader", { name: "タスク名" });
    const priority = canvas.getByRole("columnheader", { name: "優先度" });
    const dueDate = canvas.getByRole("columnheader", { name: "期限" });
    await expect(title).not.toHaveAttribute("aria-sort");
    await expect(priority).toHaveAttribute("aria-sort", "none");
    await expect(dueDate).toHaveAttribute("aria-sort", "ascending");

    await userEvent.click(priority);
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      column: "priority",
      direction: "ascending",
    });

    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      column: "dueDate",
      direction: "descending",
    });

    await userEvent.click(title);
    await expect(args.onSortChange).toHaveBeenCalledTimes(2);
  },
});

const onEdit = fn();
const onDelete = fn();

export const CellActions = meta.story({
  name: "セルのボタンを押すと、行の操作は実行せずにボタンの操作だけを実行する",
  args: {
    onRowAction: fn(),
    children: (
      <>
        <Table.Header>
          <Table.Column isRowHeader>タスク名</Table.Column>
          <Table.Column size="small">操作</Table.Column>
        </Table.Header>
        <Table.Body
          items={[
            { id: "TSK-12", title: "ログイン機能の実装" },
            { id: "TSK-13", title: "ログイン画面の作成" },
          ]}
        >
          {({ id, title }) => (
            <Table.Row>
              <Table.Cell>{title}</Table.Cell>
              <Table.Cell>
                <IconButton
                  icon={PencilIcon}
                  size="small"
                  variant="tertiary"
                  aria-label={`${title}を編集`}
                  onPress={() => onEdit(id)}
                />
                <IconButton
                  icon={Trash2Icon}
                  size="small"
                  variant="tertiary"
                  aria-label={`${title}を削除`}
                  onPress={() => onDelete(id)}
                />
              </Table.Cell>
            </Table.Row>
          )}
        </Table.Body>
      </>
    ),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "ログイン機能の実装を編集" }));
    await expect(onEdit).toHaveBeenLastCalledWith("TSK-12");

    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(onDelete).toHaveBeenLastCalledWith("TSK-12");
    await expect(args.onRowAction).not.toHaveBeenCalled();
  },
});

export const TextSelection = meta.story({
  name: "セルの文字をドラッグで選べて、そのときは行の操作を実行しない",
  args: { onRowAction: fn(), selectionMode: "multiple" },
  play: async ({ args, canvas, userEvent }) => {
    const cell = await canvas.findByRole("rowheader", { name: "ログイン機能の実装" });
    await userEvent.pointer({ keys: "[MouseLeft>]", target: cell, offset: 0 });
    await expect(cell).toHaveStyle({ userSelect: "text" });
    await userEvent.pointer([{ target: cell, offset: 4 }, { keys: "[/MouseLeft]" }]);
    await expect(getSelection()?.toString()).toBe("ログイン");
    await expect(args.onRowAction).not.toHaveBeenCalled();

    const [, checkbox] = canvas.getAllByRole("checkbox");
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
  },
});

export const Selection = meta.story({
  name: "複数選択なら、チェックボックスで行を 1 つずつ、または見出しからまとめて選ぶ",
  args: { selectionMode: "multiple" },
  play: async ({ canvas, userEvent }) => {
    const [selectAll, ...rows] = await canvas.findAllByRole("checkbox");
    await expect(rows).toHaveLength(3);
    await userEvent.click(rows[0]);
    await expect(rows[0]).toBeChecked();
    await expect(rows[1]).not.toBeChecked();
    await expect(selectAll).toBePartiallyChecked();
    await userEvent.click(selectAll);
    for (const row of rows) {
      await expect(row).toBeChecked();
    }
  },
});

type TaskNode = {
  id: string;
  title: string;
  children?: TaskNode[];
};

const renderTaskNode = ({ id, title, children }: TaskNode) => (
  <Table.Row key={id} id={id}>
    <Table.Cell>{id}</Table.Cell>
    <Table.Cell>{title}</Table.Cell>
    {children?.map(renderTaskNode)}
  </Table.Row>
);

export const Tree = meta.story({
  name: "親子の行を字下げして、ボタンか矢印キーで開閉する",
  args: {
    treeColumn: "title",
    defaultExpandedKeys: ["TSK-12", "TSK-13"],
    selectionMode: "multiple",
    onRowAction: fn(),
    children: (
      <>
        <Table.Header>
          <Table.Column id="id" size="small">
            ID
          </Table.Column>
          <Table.Column id="title" isRowHeader>
            タスク名
          </Table.Column>
        </Table.Header>
        <Table.Body>
          {renderTaskNode({
            id: "TSK-12",
            title: "ログイン機能の実装",
            children: [
              {
                id: "TSK-13",
                title: "ログイン画面の作成",
                children: [{ id: "TSK-16", title: "入力欄の配置" }],
              },
              { id: "TSK-14", title: "入力チェックの実装" },
            ],
          })}
          {renderTaskNode({ id: "TSK-15", title: "テスト用データの準備" })}
        </Table.Body>
      </>
    ),
  },
  play: async ({ args, canvas, userEvent }) => {
    const parent = await canvas.findByRole("row", { name: /ログイン画面の作成/ });
    await expect(canvas.getByRole("row", { name: "入力欄の配置" })).toHaveAttribute(
      "aria-level",
      "3",
    );

    await userEvent.click(
      within(parent).getByRole("button", { name: "折りたたむ ログイン画面の作成" }),
    );
    await waitFor(() =>
      expect(canvas.queryByRole("row", { name: "入力欄の配置" })).not.toBeInTheDocument(),
    );
    await expect(args.onRowAction).not.toHaveBeenCalled();

    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(canvas.getByRole("row", { name: "入力欄の配置" })).toBeVisible());

    await userEvent.keyboard("{ArrowLeft}{ArrowDown}");
    await expect(canvas.getByRole("row", { name: "入力チェックの実装" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}{ArrowRight}");

    await userEvent.click(within(parent).getByRole("checkbox"));
    await expect(within(parent).getByRole("checkbox")).toBeChecked();
    await expect(
      within(canvas.getByRole("row", { name: "入力欄の配置" })).getByRole("checkbox"),
    ).not.toBeChecked();
  },
});

export const Group = meta.story({
  name: "見出しの行で行をまとめ、キーボードでは見出しの行を飛ばして移動する",
  args: {
    children: (
      <>
        <Table.Header>
          <Table.Column size="small">ID</Table.Column>
          <Table.Column isRowHeader>タスク名</Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.GroupRow id="todo" colSpan={2}>
            Todo
          </Table.GroupRow>
          {renderTaskNode({ id: "TSK-13", title: "ログイン画面の作成" })}
          <Table.GroupRow id="done" colSpan={2}>
            Done
          </Table.GroupRow>
          {renderTaskNode({ id: "TSK-15", title: "テスト用データの準備" })}
        </Table.Body>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("gridcell", { name: "Todo" })).toBeVisible();
    await userEvent.tab();
    await expect(canvas.getByRole("row", { name: "ログイン画面の作成" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(canvas.getByRole("row", { name: "テスト用データの準備" })).toHaveFocus();
  },
});

export const StickyHeader = meta.story({
  name: "縦に長いときは見出しを上端に固定し、キーボードで選んだセルを見出しの下に隠さない",
  args: {
    selectionMode: "multiple",
    children: renderTasks(
      Array.from({ length: 40 }, (_, index) => ({
        id: `TSK-${index + 1}`,
        title: `タスク ${index + 1}`,
      })),
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const heading = await canvas.findByRole("columnheader", { name: "タスク名" });
    await userEvent.click(canvas.getByRole("rowheader", { name: "タスク 40" }));
    await expect(heading.getBoundingClientRect().top).toBe(0);

    await userEvent.keyboard("{ArrowUp>30/}");
    const cell = canvas.getByRole("rowheader", { name: "タスク 10" });
    await expect(cell).toHaveFocus();
    await expect(cell.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      heading.getBoundingClientRect().bottom,
    );
  },
});

export const Empty = meta.story({
  args: { children: renderTasks([]) },
});
