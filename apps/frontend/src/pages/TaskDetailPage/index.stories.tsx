import { useState, type ComponentProps } from "react";
import { useRouter } from "@tanstack/react-router";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked, screen, waitFor, within } from "storybook/test";
import { Doc, XmlElement, XmlText } from "yjs";
import { useToday } from "@/hooks/useToday.ts";
import { createTask } from "@/test/createTask.ts";
import type { Workspace } from "@/types/workspace.ts";
import preview from "../../../.storybook/preview.tsx";
import { TaskDetailPage } from "./index.tsx";

const createDescription = (text: string) => {
  const fragment = new Doc().getXmlFragment("description");
  const paragraph = new XmlElement("paragraph");
  paragraph.insert(0, [new XmlText(text)]);
  fragment.insert(0, [paragraph]);
  return fragment;
};

const workspace: Workspace = {
  id: "workspace-1",
  name: "制作チーム",
  idPrefix: "TSK",
  members: [
    { id: "tanaka", name: "田中", imageUrl: "" },
    { id: "sato", name: "佐藤", imageUrl: "" },
  ],
  tags: [
    { id: "auth", name: "認証", color: "#0d7a61" },
    { id: "test", name: "テスト", color: "#b45309" },
  ],
  tasks: [
    createTask(12, {
      title: "ログイン機能の実装",
      status: "in_progress",
      priority: "high",
      assigneeId: "tanaka",
      dueDate: "2026-12-20",
      estimate: 3,
      tagIds: ["auth"],
      updatedBy: "sato",
    }),
    createTask(14, { title: "入力チェックの実装", parentTaskId: "task-12" }),
    createTask(13, { title: "ログイン画面の作成", parentTaskId: "task-12" }),
    createTask(16, { displayId: null, title: "入力欄の配置", parentTaskId: "task-13" }),
  ],
};

const EditableTaskDetailPage = ({
  workspace: defaultWorkspace,
  actions,
  ...props
}: ComponentProps<typeof TaskDetailPage>) => {
  const [tasks, setTasks] = useState(defaultWorkspace.tasks);

  return (
    <TaskDetailPage
      {...props}
      workspace={{ ...defaultWorkspace, tasks }}
      actions={{
        addTask: (task) => {
          actions.addTask(task);
          setTasks((prev) => [
            ...prev,
            createTask(100 + prev.length, { ...task, displayId: null }),
          ]);
        },
        updateTask: (id, changes) => {
          actions.updateTask(id, changes);
          setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, ...changes } : task)));
        },
        deleteTask: (id) => {
          actions.deleteTask(id);
          setTasks((prev) => prev.filter((task) => task.id !== id));
        },
      }}
    />
  );
};

const CurrentPath = () => {
  const router = useRouter();
  return <output aria-label="現在のパス">{router.state.location.pathname}</output>;
};

const selectOption = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  { label, option }: { label: string; option: string },
) => {
  await userEvent.click(await canvas.findByRole("button", { name: new RegExp(` ${label}$`) }));
  await userEvent.click(await screen.findByRole("option", { name: option }));
};

const meta = preview.meta({
  component: TaskDetailPage,
  args: {
    taskId: "task-12",
    workspace,
    actions: { addTask: fn(), updateTask: fn(), deleteTask: fn() },
    description: null,
  },
  render: (args) => (
    <>
      <EditableTaskDetailPage {...args} />
      <CurrentPath />
    </>
  ),
  beforeEach: () => {
    mocked(useToday).mockReturnValue("2026-12-18");
  },
});

export const Default = meta.story({
  name: "属性、本文、直下の子タスク、作成日時、更新日時、更新者を表示する",
  args: {
    description: createDescription("メールアドレスとパスワードでログインできるようにする。"),
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("textbox", { name: "タスク名" })).toHaveValue(
      "ログイン機能の実装",
    );
    await expect(canvas.getByText("制作チーム")).toBeVisible();
    await expect(canvas.getByText("TSK-12")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "In Progress ステータス" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "High 優先度" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "田中 担当者" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "2026/12/20 期限" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "工数（人日）" })).toHaveValue("3");
    await expect(canvas.getByRole("button", { name: "認証 タグ" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "詳細" })).toHaveTextContent(
      "メールアドレスとパスワードでログインできるようにする。",
    );
    await expect(canvas.getAllByRole("listitem").map((childTask) => childTask.textContent)).toEqual(
      ["TSK-13ログイン画面の作成", "TSK-14入力チェックの実装"],
    );
    await expect(canvas.getByText("作成日時")).toBeVisible();
    await expect(canvas.getByText("更新日時")).toBeVisible();
    await expect(canvas.getByText("更新者").nextElementSibling).toHaveTextContent("佐藤");
    await expect(canvas.queryByText("期限切れ")).not.toBeInTheDocument();
  },
});

export const EditProperties = meta.story({
  name: "属性を選ぶと、選んだタスクだけを変更する",
  play: async ({ args, canvas, userEvent }) => {
    const { updateTask } = args.actions;
    await selectOption({ canvas, userEvent }, { label: "ステータス", option: "Done" });
    await expect(updateTask).toHaveBeenLastCalledWith("task-12", { status: "done" });
    await selectOption({ canvas, userEvent }, { label: "優先度", option: "Urgent" });
    await expect(updateTask).toHaveBeenLastCalledWith("task-12", { priority: "urgent" });
    await selectOption({ canvas, userEvent }, { label: "担当者", option: "佐藤" });
    await expect(updateTask).toHaveBeenLastCalledWith("task-12", { assigneeId: "sato" });
    await selectOption({ canvas, userEvent }, { label: "担当者", option: "未割当" });
    await expect(updateTask).toHaveBeenLastCalledWith("task-12", { assigneeId: null });
    await selectOption({ canvas, userEvent }, { label: "タグ", option: "テスト" });
    await expect(updateTask).toHaveBeenLastCalledWith("task-12", { tagIds: ["auth", "test"] });
    await expect(updateTask).toHaveBeenCalledTimes(5);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    await expect(canvas.getByLabelText("現在のパス")).toHaveTextContent(/^\/$/);
  },
});

export const EditDueDate = meta.story({
  name: "期限を過ぎた日付に変えると、期限切れと表示する",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "2026/12/20 期限" }));
    await userEvent.click(await screen.findByRole("button", { name: /12月17日/ }));
    await expect(args.actions.updateTask).toHaveBeenLastCalledWith("task-12", {
      dueDate: "2026-12-17",
    });
    await expect(await canvas.findByText("期限切れ")).toBeVisible();
  },
});

export const EditTitle = meta.story({
  name: "タスク名は Enter で保存し、Esc で元に戻す。空白だけなら保存しない",
  play: async ({ args, canvas, userEvent }) => {
    const { updateTask } = args.actions;
    const title = await canvas.findByRole("textbox", { name: "タスク名" });
    await userEvent.clear(title);
    await userEvent.type(title, "ログインの実装{Enter}");
    await expect(updateTask).toHaveBeenCalledExactlyOnceWith("task-12", {
      title: "ログインの実装",
    });

    await userEvent.type(title, "を取り消す{Escape}");
    await expect(title).toHaveValue("ログインの実装");
    await expect(title).not.toHaveFocus();

    await userEvent.clear(title);
    await userEvent.type(title, "　{Enter}");
    await expect(await canvas.findByText("タスク名を入力してください。")).toBeVisible();
    await expect(title).toBeInvalid();
    await expect(updateTask).toHaveBeenCalledTimes(1);
    await expect(canvas.getByLabelText("現在のパス")).toHaveTextContent(/^\/$/);
  },
});

export const EditEstimate = meta.story({
  name: "工数は 0.5 か 1 以上の整数だけを保存し、空なら未設定にする",
  play: async ({ args, canvas, userEvent }) => {
    const { updateTask } = args.actions;
    const estimate = await canvas.findByRole("textbox", { name: "工数（人日）" });
    await userEvent.clear(estimate);
    await userEvent.type(estimate, "1.5");
    await userEvent.tab();
    await expect(
      await canvas.findByText("0.5 または 1 以上の整数で入力してください。"),
    ).toBeVisible();
    await expect(updateTask).not.toHaveBeenCalled();

    await userEvent.clear(estimate);
    await userEvent.type(estimate, "0.5{Enter}");
    await expect(updateTask).toHaveBeenLastCalledWith("task-12", { estimate: 0.5 });

    await userEvent.clear(estimate);
    await userEvent.tab();
    await expect(updateTask).toHaveBeenLastCalledWith("task-12", { estimate: null });
  },
});

export const RemovedMemberAndTag = meta.story({
  name: "チームを抜けた担当者は未割当、更新者は元メンバーとし、削除されたタグは表示しない",
  args: { workspace: { ...workspace, members: [], tags: [] } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "未割当 担当者" })).toBeVisible();
    await expect(canvas.getByText("更新者").nextElementSibling).toHaveTextContent("元メンバー");
    await expect(canvas.getByRole("button", { name: "なし タグ" })).toBeVisible();
  },
});

export const LongTitle = meta.story({
  name: "長いタスク名も、折り返して全文を表示する",
  args: {
    workspace: {
      ...workspace,
      tasks: [createTask(12, { title: "とても長いタスク名".repeat(40) })],
    },
  },
  play: async ({ canvas }) => {
    const title = await canvas.findByRole("textbox", { name: "タスク名" });
    await expect(title.scrollHeight).toBeLessThanOrEqual(title.clientHeight);
  },
});

export const AddChildTask = meta.story({
  name: "子タスクを名前だけで続けて追加し、Esc で入力欄を閉じる",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "子タスクを追加" }));
    const title = canvas.getByRole("textbox", { name: "子タスク名" });
    await expect(title).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByText("タスク名を入力してください。")).toBeVisible();
    await expect(args.actions.addTask).not.toHaveBeenCalled();

    await userEvent.keyboard("エラーの表示{Enter}");
    await expect(await canvas.findByRole("link", { name: "エラーの表示" })).toBeVisible();
    await expect(args.actions.addTask).toHaveBeenCalledExactlyOnceWith({
      title: "エラーの表示",
      parentTaskId: "task-12",
    });
    await expect(title).toHaveValue("");

    await userEvent.keyboard("{Escape}");
    await expect(title).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "子タスクを追加" })).toHaveFocus();
    await expect(canvas.getByLabelText("現在のパス")).toHaveTextContent(/^\/$/);
  },
});

export const ChildTask = meta.story({
  name: "子タスクからは、親タスクへ移動でき、孫タスクを追加できる",
  args: { taskId: "task-13" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "ログイン機能の実装" })).toHaveAttribute(
      "href",
      "/teams/workspace-1/tasks/task-12",
    );
    await expect(canvas.getByRole("link", { name: "入力欄の配置" })).toHaveAttribute(
      "href",
      "/teams/workspace-1/tasks/task-16",
    );
    await expect(canvas.getByRole("button", { name: "子タスクを追加" })).toBeVisible();
  },
});

export const GrandchildTask = meta.story({
  name: "孫タスクには、子タスクを追加する操作を出さない",
  args: { taskId: "task-16" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("TSK-…")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "ログイン画面の作成" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "子タスク" })).not.toBeInTheDocument();
  },
});

export const Delete = meta.story({
  name: "確認してからタスクを削除し、一覧に戻る",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "タスクを削除" }));
    await screen.findByRole("alertdialog", { name: "「ログイン機能の実装」を削除しますか？" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await expect(args.actions.deleteTask).not.toHaveBeenCalled();
    await expect(canvas.getByLabelText("現在のパス")).toHaveTextContent(/^\/$/);

    await userEvent.click(canvas.getByRole("button", { name: "タスクを削除" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    await userEvent.click(dialog.getByRole("button", { name: "削除する" }));
    await expect(args.actions.deleteTask).toHaveBeenCalledExactlyOnceWith("task-12");
  },
});

export const DescriptionPending = meta.story({
  name: "本文を取得するまでは、空欄と区別して編集を止める",
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText("本文を取得しています。取得が終わるまで編集できません。"),
    ).toBeVisible();
    await expect(canvas.queryByRole("textbox", { name: "詳細" })).not.toBeInTheDocument();
  },
});

export const Missing = meta.story({
  name: "タスクがなければ、その旨と一覧へのリンクを表示する",
  args: { taskId: "unknown" },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: "タスクが見つかりません" }),
    ).toBeVisible();
    await expect(canvas.getByRole("link", { name: "一覧に戻る" })).toHaveAttribute(
      "href",
      "/teams/workspace-1/tasks",
    );
  },
});
