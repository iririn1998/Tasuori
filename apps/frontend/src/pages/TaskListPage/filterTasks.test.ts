import * as v from "valibot";
import type { Task } from "@/schema/taskSchema.ts";
import { createTask } from "@/test/createTask.ts";
import { filterTasks } from "./filterTasks.ts";
import { taskListQuerySchema, type TaskListQuery } from "./schema/taskListQuerySchema.ts";

const TODAY = "2026-12-18";

const filterIds = (tasks: Task[], query: Partial<TaskListQuery>) =>
  filterTasks(
    tasks,
    { ...v.getDefaults(taskListQuerySchema), ...query } as TaskListQuery,
    TODAY,
  ).map((task) => task.displayId);

describe("filterTasks", () => {
  it("条件がなければ、すべてのタスクを返す", () => {
    expect(filterIds([createTask(1), createTask(2)], {})).toEqual(["TSK-1", "TSK-2"]);
  });

  it.each([
    ["ID", "tsk-1"],
    ["タスク名", "LOGIN"],
    ["詳細", "パスワード"],
    ["前後に空白がある語", " login "],
  ])("%sで検索する", (_, keyword) => {
    const tasks = [
      createTask(1, { title: "Login 画面", description: "メールとパスワード" }),
      createTask(2),
    ];
    expect(filterIds(tasks, { keyword })).toEqual(["TSK-1"]);
  });

  it("採番前のタスクも、タスク名で検索できる", () => {
    const tasks = [createTask(1, { displayId: null, title: "ログイン" }), createTask(2)];
    expect(filterIds(tasks, { keyword: "ログイン" })).toEqual([null]);
  });

  it("担当者で絞り込み、未割当も選べる", () => {
    const tasks = [
      createTask(1, { assigneeId: "tanaka" }),
      createTask(2, { assigneeId: "sato" }),
      createTask(3),
    ];
    expect(filterIds(tasks, { assignee: ["tanaka"] })).toEqual(["TSK-1"]);
    expect(filterIds(tasks, { assignee: ["sato", "unset"] })).toEqual(["TSK-2", "TSK-3"]);
  });

  it("期限切れには今日が期限のタスクを含めない", () => {
    const tasks = [
      createTask(1, { dueDate: "2026-12-17" }),
      createTask(2, { dueDate: "2026-12-18" }),
      createTask(3, { dueDate: "2026-12-19" }),
      createTask(4),
    ];
    expect(filterIds(tasks, { due: ["overdue"] })).toEqual(["TSK-1"]);
    expect(filterIds(tasks, { due: ["today"] })).toEqual(["TSK-2"]);
    expect(filterIds(tasks, { due: ["unset"] })).toEqual(["TSK-4"]);
  });

  it("タグは、選んだもののいずれかが付いていれば残す", () => {
    const tasks = [
      createTask(1, { tagIds: ["a", "b"] }),
      createTask(2, { tagIds: ["c"] }),
      createTask(3),
    ];
    expect(filterIds(tasks, { tag: ["b", "c"] })).toEqual(["TSK-1", "TSK-2"]);
  });

  it("工数で絞り込み、未設定も選べる", () => {
    const tasks = [createTask(1, { estimate: 0.5 }), createTask(2, { estimate: 5 }), createTask(3)];
    expect(filterIds(tasks, { estimate: ["0.5"] })).toEqual(["TSK-1"]);
    expect(filterIds(tasks, { estimate: ["5", "unset"] })).toEqual(["TSK-2", "TSK-3"]);
  });

  it("複数の項目を選んだら、すべてに一致するタスクだけを残す", () => {
    const tasks = [
      createTask(1, { status: "done", priority: "high" }),
      createTask(2, { status: "done", priority: "low" }),
      createTask(3, { status: "todo", priority: "high" }),
    ];
    expect(filterIds(tasks, { status: ["done"], priority: ["high"] })).toEqual(["TSK-1"]);
  });
});
