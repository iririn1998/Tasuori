import { useUser } from "@clerk/react";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked, screen, waitFor, within } from "storybook/test";
import { useToday } from "@/hooks/useToday.ts";
import { createTask } from "@/test/createTask.ts";
import type { Member, Workspace } from "@/types/workspace.ts";
import preview from "../../../.storybook/preview.tsx";
import { TaskListPage } from "./index.tsx";

const createMember = (id: string, name: string, color: string): Member => ({
  id,
  name,
  imageUrl: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${color}"/><text x="16" y="21" font-size="14" text-anchor="middle" fill="#fff">${name[0]}</text></svg>`,
  )}`,
});

const workspace: Workspace = {
  id: "workspace-1",
  name: "制作チーム",
  idPrefix: "TSK",
  members: [
    createMember("tanaka", "田中", "#0d7a61"),
    createMember("sato", "佐藤", "#b45309"),
    createMember("suzuki", "鈴木", "#4f4bd6"),
  ],
  tasks: [
    createTask(12, {
      title: "ログイン機能の実装",
      status: "in_progress",
      priority: "high",
      assigneeId: "tanaka",
      dueDate: "2026-12-20",
      estimate: 3,
    }),
    createTask(13, {
      title: "ログイン画面の作成",
      priority: "medium",
      assigneeId: "sato",
      dueDate: "2026-12-18",
      estimate: 1,
      parentTaskId: "task-12",
      updatedAt: "2026-12-16T06:30:00Z",
    }),
    createTask(14, {
      title: "入力チェックの実装",
      priority: "medium",
      assigneeId: "tanaka",
      dueDate: "2026-12-19",
      estimate: 0.5,
      parentTaskId: "task-12",
    }),
    createTask(15, {
      title: "テスト用データの準備",
      priority: "low",
      assigneeId: "suzuki",
      dueDate: "2026-12-16",
      estimate: 1,
    }),
    createTask(16, {
      displayId: null,
      title: "JWT の有効期限を見直す",
      status: "backlog",
      priority: "urgent",
    }),
  ],
};

type Canvas = StoryContext["canvas"];

const getTitles = (canvas: Canvas) =>
  canvas.queryAllByRole("rowheader").map((cell) => cell.textContent);

const expectTitles = (canvas: Canvas, titles: string[]) =>
  waitFor(() => expect(getTitles(canvas)).toEqual(titles));

const getRow = (canvas: Canvas, title: string) => canvas.getByText(title).closest("tr")!;

const selectOption = async (
  { canvas, userEvent }: { canvas: Pick<Canvas, "findByRole"> } & Pick<StoryContext, "userEvent">,
  { label, option }: { label: string; option: string },
) => {
  const trigger = await canvas.findByRole("button", { name: new RegExp(` ${label}$`) });
  await userEvent.click(trigger);
  await userEvent.click(await screen.findByRole("option", { name: option }));
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
};

const openFilters = async ({ canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">) => {
  await userEvent.click(await canvas.findByRole("button", { name: "絞り込み" }));
  return within(await screen.findByRole("dialog", { name: "絞り込み" }));
};

const selectFilter = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  { label, option }: { label: string; option: string },
) => {
  const panel = await openFilters({ canvas, userEvent });
  await selectOption({ canvas: panel, userEvent }, { label, option });
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
};

const getAppliedFilters = (canvas: Canvas) =>
  canvas.queryAllByRole("row", { name: /: / }).map((chip) => chip.textContent);

const meta = preview.meta({
  component: TaskListPage,
  args: {
    scope: "all",
    workspace,
    actions: { addTask: fn(), updateTask: fn(), deleteTask: fn() },
    syncStatus: { unsentTaskIds: [], failedTaskId: null, isReadOnly: false },
  },
  beforeEach: () => {
    mocked(useToday).mockReturnValue("2026-12-18");
    mocked(useUser).mockReturnValue({
      isLoaded: true,
      isSignedIn: true,
      user: { id: "tanaka" },
    } as unknown as ReturnType<typeof useUser>);
  },
});

export const Default = meta.story({
  name: "タスクごとに 7 項目を表示し、未設定の項目は空欄にする",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "全タスク" })).toBeVisible();
    await expect(canvas.getAllByRole("columnheader").map((column) => column.textContent)).toEqual([
      "状態",
      "ID",
      "タスク名",
      "優先度",
      "担当",
      "期限",
      "工数",
    ]);

    const row = within(getRow(canvas, "ログイン機能の実装"));
    await expect(row.getByRole("img", { name: "In Progress" })).toBeVisible();
    await expect(row.getByText("TSK-12")).toBeVisible();
    await expect(row.getByRole("img", { name: "High" })).toBeVisible();
    await expect(row.getByRole("img", { name: "田中" })).toBeVisible();
    await expect(row.getByText("12/20")).toBeVisible();
    await expect(row.getByText("3人日")).toBeVisible();

    const [status, id, priority, ...unsetCells] = within(
      getRow(canvas, "JWT の有効期限を見直す"),
    ).getAllByRole("gridcell");
    await expect(within(status).getByRole("img", { name: "Backlog" })).toBeVisible();
    await expect(id).toHaveTextContent("TSK-…");
    await expect(within(priority).getByRole("img", { name: "Urgent" })).toBeVisible();
    await expect(unsetCells).toHaveLength(3);
    for (const cell of unsetCells) {
      await expect(cell).toHaveTextContent(/^$/);
      await expect(within(cell).queryByRole("img")).not.toBeInTheDocument();
    }
  },
});

export const Overdue = meta.story({
  name: "期限を過ぎたタスクには、期限切れの印を付ける",
  play: async ({ canvas }) => {
    await canvas.findByRole("treegrid");
    await expect(
      within(getRow(canvas, "テスト用データの準備")).getByRole("img", { name: "期限切れ" }),
    ).toBeVisible();
    await expect(
      within(getRow(canvas, "ログイン画面の作成")).queryByRole("img", { name: "期限切れ" }),
    ).not.toBeInTheDocument();
  },
});

export const SyncIcons = meta.story({
  name: "サーバーに保存できていない変更があるタスクには、未送信か保存失敗の印を付ける",
  args: {
    syncStatus: {
      unsentTaskIds: ["task-12", "task-15"],
      failedTaskId: "task-12",
      isReadOnly: false,
    },
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("treegrid");
    const failed = within(getRow(canvas, "ログイン機能の実装"));
    await expect(failed.getByRole("img", { name: "保存失敗" })).toBeVisible();
    await expect(failed.queryByRole("img", { name: "未送信" })).not.toBeInTheDocument();

    // 通信できていればすぐ送れるので、未送信の印は少し待ってから出す
    const unsent = within(getRow(canvas, "テスト用データの準備"));
    await expect(unsent.queryByRole("img", { name: "未送信" })).not.toBeInTheDocument();
    await expect(
      await unsent.findByRole("img", { name: "未送信" }, { timeout: 3000 }),
    ).toBeVisible();
    await expect(
      within(getRow(canvas, "ログイン画面の作成")).queryByRole("img", { name: /未送信|保存失敗/ }),
    ).not.toBeInTheDocument();
  },
});

export const CreateTask = meta.story({
  name: "「タスクを作成」から、タスク名だけを入れて最上位のタスクを作り、一覧に留まる",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "タスクを作成" }));
    const dialog = within(await screen.findByRole("dialog", { name: "タスクを作成" }));
    const title = dialog.getByRole("textbox", { name: "タスク名" });
    await expect(title).toHaveFocus();
    await userEvent.click(dialog.getByRole("button", { name: "作成する" }));
    await expect(await dialog.findByText("タスク名を入力してください。")).toBeVisible();

    await userEvent.type(title, "  デザインの確認  {Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(args.actions.addTask).toHaveBeenCalledExactlyOnceWith({
      title: "デザインの確認",
      parentTaskId: null,
    });
    await expect(canvas.getByRole("heading", { name: "全タスク" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "タスクを作成" })).toHaveFocus();
  },
});

export const CancelCreateTask = meta.story({
  name: "キャンセルか Escape で、作らずに閉じる。開き直すと入力は空になる",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "タスクを作成" }));
    await userEvent.type(await screen.findByRole("textbox", { name: "タスク名" }), "下書き");
    await userEvent.click(screen.getByRole("button", { name: "キャンセル" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(canvas.getByRole("button", { name: "タスクを作成" }));
    await expect(await screen.findByRole("textbox", { name: "タスク名" })).toHaveValue("");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(args.actions.addTask).not.toHaveBeenCalled();
  },
});

export const ReadOnly = meta.story({
  name: "このタブで編集できない間は、タスクを作れない",
  args: { syncStatus: { unsentTaskIds: [], failedTaskId: null, isReadOnly: true } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "タスクを作成" })).toBeDisabled();
  },
});

export const Tree = meta.story({
  name: "子タスクを字下げし、親タスクごとに開閉する",
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("treegrid");
    await expect(getRow(canvas, "ログイン画面の作成")).toHaveAttribute("aria-level", "2");

    await userEvent.click(canvas.getByRole("button", { name: /^折りたたむ/ }));
    await expectTitles(canvas, [
      "ログイン機能の実装",
      "テスト用データの準備",
      "JWT の有効期限を見直す",
    ]);

    await userEvent.click(await canvas.findByRole("button", { name: /^展開/ }));
    await expectTitles(canvas, [
      "ログイン機能の実装",
      "ログイン画面の作成",
      "入力チェックの実装",
      "テスト用データの準備",
      "JWT の有効期限を見直す",
    ]);
  },
});

export const SortColumns = meta.story({
  name: "どの見出しからも並べ替えられる",
  play: async ({ canvas, userEvent }) => {
    for (const header of await canvas.findAllByRole("columnheader")) {
      await userEvent.click(header);
      await waitFor(() =>
        expect(header).toHaveAttribute("aria-sort", expect.stringMatching(/ending$/)),
      );
    }
  },
});

export const Search = meta.story({
  name: "ID とタスク名で検索し、子だけが一致しても表示する",
  play: async ({ canvas, userEvent }) => {
    const search = await canvas.findByRole("searchbox", { name: "タスクを検索" });
    await userEvent.type(search, "画面");
    await expect(search).toHaveValue("画面");
    await expectTitles(canvas, ["ログイン画面の作成"]);

    await userEvent.clear(search);
    await userEvent.type(search, "tsk-15");
    await expectTitles(canvas, ["テスト用データの準備"]);

    await userEvent.type(search, "と一致しない");
    await expect(await canvas.findByText("条件に一致するタスクはありません。")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: /クリア/ }));
    await waitFor(() => expect(getTitles(canvas)).toHaveLength(5));
  },
});

export const Filter = meta.story({
  name: "同じ項目ではいずれか、項目どうしではすべてに一致するタスクに絞り込む",
  play: async ({ canvas, userEvent }) => {
    await selectFilter({ canvas, userEvent }, { label: "担当者", option: "田中" });
    await expectTitles(canvas, ["ログイン機能の実装", "入力チェックの実装"]);

    await selectFilter({ canvas, userEvent }, { label: "担当者", option: "鈴木" });
    await expectTitles(canvas, [
      "ログイン機能の実装",
      "入力チェックの実装",
      "テスト用データの準備",
    ]);

    await selectFilter({ canvas, userEvent }, { label: "状態", option: "Todo" });
    await expectTitles(canvas, ["入力チェックの実装", "テスト用データの準備"]);

    await selectFilter({ canvas, userEvent }, { label: "工数", option: "0.5人日" });
    await expectTitles(canvas, ["入力チェックの実装"]);
  },
});

export const FilterAll = meta.story({
  name: "どの項目も「すべて」から始まり、ほかを選ぶと外れ、選び直すと条件をなくす",
  play: async ({ canvas, userEvent }) => {
    const panel = await openFilters({ canvas, userEvent });
    for (const label of ["担当者", "状態", "期限", "優先度", "工数"]) {
      await userEvent.click(panel.getByRole("button", { name: `すべて ${label}` }));
      const [all, ...others] = await screen.findAllByRole("option");
      await expect(all).toHaveAccessibleName("すべて");
      await expect(all).toHaveAttribute("aria-selected", "true");

      await userEvent.click(others[0]);
      await waitFor(() => expect(others[0]).toHaveAttribute("aria-selected", "true"));
      await expect(all).toHaveAttribute("aria-selected", "false");

      await userEvent.click(all);
      await waitFor(() => expect(all).toHaveAttribute("aria-selected", "true"));
      await expect(others[0]).toHaveAttribute("aria-selected", "false");

      await userEvent.click(all);
      await expect(all).toHaveAttribute("aria-selected", "true");

      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    }

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(getTitles(canvas)).toHaveLength(5));
    await expect(getAppliedFilters(canvas)).toEqual([]);
  },
});

export const RemoveFilter = meta.story({
  name: "適用中の条件だけを一覧に表示し、1 つずつでもまとめてでも解除できる",
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("heading", { name: "全タスク" });
    await expect(getAppliedFilters(canvas)).toEqual([]);
    await expect(canvas.queryByRole("button", { name: "すべて解除" })).not.toBeInTheDocument();

    await selectFilter({ canvas, userEvent }, { label: "担当者", option: "田中" });
    await selectFilter({ canvas, userEvent }, { label: "状態", option: "Todo" });
    await selectFilter({ canvas, userEvent }, { label: "状態", option: "In Progress" });
    await expect(getAppliedFilters(canvas)).toEqual(["担当者: 田中", "状態: Todo、In Progress"]);

    await userEvent.click(canvas.getByRole("button", { name: /^削除 担当者/ }));
    await expectTitles(canvas, [
      "ログイン機能の実装",
      "ログイン画面の作成",
      "入力チェックの実装",
      "テスト用データの準備",
    ]);
    await expect(getAppliedFilters(canvas)).toEqual(["状態: Todo、In Progress"]);

    await selectFilter({ canvas, userEvent }, { label: "期限", option: "未設定" });
    await userEvent.click(canvas.getByRole("button", { name: "すべて解除" }));
    await waitFor(() => expect(getTitles(canvas)).toHaveLength(5));
    await expect(getAppliedFilters(canvas)).toEqual([]);
  },
});

export const Sort = meta.story({
  name: "見出しを押すたびに昇順・降順・手動順と切り替え、同じ親の中で並べ替える。未設定は降順でも最後にする",
  play: async ({ canvas, userEvent }) => {
    const manualTitles = [
      "ログイン機能の実装",
      "ログイン画面の作成",
      "入力チェックの実装",
      "テスト用データの準備",
      "JWT の有効期限を見直す",
    ];
    const estimate = await canvas.findByRole("columnheader", { name: "工数" });
    const priority = canvas.getByRole("columnheader", { name: "優先度" });
    await expect(estimate).toHaveAttribute("aria-sort", "none");
    await expectTitles(canvas, manualTitles);

    await userEvent.click(estimate);
    await waitFor(() => expect(estimate).toHaveAttribute("aria-sort", "ascending"));
    await expectTitles(canvas, [
      "テスト用データの準備",
      "ログイン機能の実装",
      "入力チェックの実装",
      "ログイン画面の作成",
      "JWT の有効期限を見直す",
    ]);
    await userEvent.click(estimate);
    await waitFor(() => expect(estimate).toHaveAttribute("aria-sort", "descending"));
    await expectTitles(canvas, manualTitles);

    await userEvent.click(priority);
    await waitFor(() => expect(priority).toHaveAttribute("aria-sort", "ascending"));
    await expect(estimate).toHaveAttribute("aria-sort", "none");
    await expectTitles(canvas, [
      "JWT の有効期限を見直す",
      "ログイン機能の実装",
      "ログイン画面の作成",
      "入力チェックの実装",
      "テスト用データの準備",
    ]);

    await userEvent.click(priority);
    await waitFor(() => expect(priority).toHaveAttribute("aria-sort", "descending"));
    await userEvent.click(priority);
    await waitFor(() => expect(priority).toHaveAttribute("aria-sort", "none"));
    await expectTitles(canvas, manualTitles);
  },
});

export const Mine = meta.story({
  name: "マイタスクでは自分のタスクだけを表示し、今日期限・期限切れで絞り込む。タスクは作れない",
  args: { scope: "mine" },
  beforeEach: () => {
    mocked(useToday).mockReturnValue("2026-12-20");
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "マイタスク" })).toBeVisible();
    await expectTitles(canvas, ["ログイン機能の実装", "入力チェックの実装"]);
    // 作ったタスクは未割当で、マイタスクには出ないため
    await expect(canvas.queryByRole("button", { name: "タスクを作成" })).not.toBeInTheDocument();

    const panel = await openFilters({ canvas, userEvent });
    await expect(panel.getByRole("button", { name: / 状態$/ })).toBeVisible();
    await expect(panel.queryByRole("button", { name: / 担当者$/ })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await selectFilter({ canvas, userEvent }, { label: "期限", option: "今日期限" });
    await expectTitles(canvas, ["ログイン機能の実装"]);

    await selectFilter({ canvas, userEvent }, { label: "期限", option: "期限切れ" });
    await expectTitles(canvas, ["ログイン機能の実装", "入力チェックの実装"]);
  },
});

export const KeyboardNavigation = meta.story({
  name: "J・K か上下の矢印キーで行を移動し、文字の入力中は移動しない",
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("treegrid");
    await userEvent.keyboard("j");
    await expect(getRow(canvas, "ログイン機能の実装")).toHaveFocus();
    await userEvent.keyboard("jj");
    await expect(getRow(canvas, "入力チェックの実装")).toHaveFocus();
    await userEvent.keyboard("k");
    await expect(getRow(canvas, "ログイン画面の作成")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(getRow(canvas, "入力チェックの実装")).toHaveFocus();
    await userEvent.keyboard("{Control>}k{/Control}");
    await expect(getRow(canvas, "入力チェックの実装")).toHaveFocus();

    const search = canvas.getByRole("searchbox", { name: "タスクを検索" });
    await userEvent.type(search, "jwt");
    await expect(search).toHaveFocus();
    await expect(search).toHaveValue("jwt");
    await expectTitles(canvas, ["JWT の有効期限を見直す"]);
  },
});

export const ArrowKeyFromPage = meta.story({
  name: "どこにもフォーカスがないときに矢印キーを押すと、一覧の先頭の行へ移動する",
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("treegrid");
    await userEvent.keyboard("{ArrowDown}");
    await expect(getRow(canvas, "ログイン機能の実装")).toHaveFocus();
  },
});

export const LongTitle = meta.story({
  name: "長いタスク名は 1 行に省略する",
  args: {
    workspace: {
      ...workspace,
      tasks: [
        createTask(12, { title: "短いタスク名" }),
        createTask(13, { title: "とても長いタスク名".repeat(40) }),
      ],
    },
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("treegrid");
    const title = canvas.getByText(/^とても長いタスク名/);
    await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    await expect(title.clientHeight).toBe(canvas.getByText("短いタスク名").clientHeight);
  },
});

export const Empty = meta.story({
  name: "タスクがなければ、その旨を表示する",
  args: { workspace: { ...workspace, tasks: [] } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("タスクはありません。")).toBeVisible();
  },
});
