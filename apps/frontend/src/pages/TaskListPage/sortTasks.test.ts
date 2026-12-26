import type { Task } from "@/schema/taskSchema.ts";
import { createTask } from "@/test/createTask.ts";
import type { TaskSort } from "./schema/taskListQuerySchema.ts";
import { getNextSort, sortTasks } from "./sortTasks.ts";

const sortIds = (tasks: Task[], sort: TaskSort, reverse = false) =>
  sortTasks(tasks, { sort, reverse }).map((task) => task.displayId);

describe("sortTasks", () => {
  it("手動順は sortKey の順に並べ、同じ値なら内部 ID の順にする", () => {
    const tasks = [
      createTask(3, { sortKey: "a" }),
      createTask(1, { sortKey: "b" }),
      createTask(2, { sortKey: "a" }),
    ];
    expect(sortIds(tasks, "manual")).toEqual(["TSK-2", "TSK-3", "TSK-1"]);
  });

  it("期限は近い順に並べ、未設定は最後にする", () => {
    const tasks = [
      createTask(1),
      createTask(2, { dueDate: "2027-01-05" }),
      createTask(3, { dueDate: "2026-12-20" }),
      createTask(4),
    ];
    expect(sortIds(tasks, "dueDate")).toEqual(["TSK-3", "TSK-2", "TSK-1", "TSK-4"]);
  });

  it("優先度は高い順に並べる", () => {
    const tasks = [
      createTask(1, { priority: "none" }),
      createTask(2, { priority: "low" }),
      createTask(3, { priority: "urgent" }),
      createTask(4, { priority: "medium" }),
      createTask(5, { priority: "high" }),
    ];
    expect(sortIds(tasks, "priority")).toEqual(["TSK-3", "TSK-5", "TSK-4", "TSK-2", "TSK-1"]);
  });

  it("工数は小さい順に数値で並べ、未設定は最後にする", () => {
    const tasks = [
      createTask(1),
      createTask(2, { estimate: 10 }),
      createTask(3, { estimate: 2 }),
      createTask(4, { estimate: 0.5 }),
    ];
    expect(sortIds(tasks, "estimate")).toEqual(["TSK-4", "TSK-3", "TSK-2", "TSK-1"]);
  });

  it("逆順でも未設定は最後にし、同じ値のタスクは手動順のままにする", () => {
    const tasks = [
      createTask(1),
      createTask(2, { estimate: 1 }),
      createTask(3, { estimate: 3 }),
      createTask(4, { estimate: 1 }),
      createTask(5),
    ];
    expect(sortIds(tasks, "estimate", true)).toEqual(["TSK-3", "TSK-2", "TSK-4", "TSK-1", "TSK-5"]);
  });

  it("優先度の逆順は、低い順に並べる", () => {
    const tasks = [
      createTask(1, { priority: "high" }),
      createTask(2, { priority: "none" }),
      createTask(3, { priority: "low" }),
    ];
    expect(sortIds(tasks, "priority", true)).toEqual(["TSK-2", "TSK-3", "TSK-1"]);
  });

  it("更新日時は新しい順に並べる", () => {
    const tasks = [
      createTask(1, { updatedAt: "2026-12-14T06:30:00Z" }),
      createTask(2, { updatedAt: "2026-12-14T16:00:00+09:00" }),
      createTask(3, { updatedAt: "2026-12-13T23:00:00Z" }),
    ];
    expect(sortIds(tasks, "updatedAt")).toEqual(["TSK-2", "TSK-1", "TSK-3"]);
  });
});

describe("getNextSort", () => {
  it("同じ項目を選ぶたびに、逆順、手動順の順に切り替える", () => {
    const first = getNextSort({ sort: "manual", reverse: false }, "dueDate");
    expect(first).toEqual({ sort: "dueDate", reverse: false });
    const second = getNextSort(first, "dueDate");
    expect(second).toEqual({ sort: "dueDate", reverse: true });
    expect(getNextSort(second, "dueDate")).toEqual({ sort: "manual", reverse: false });
  });

  it("逆順のときに別の項目を選ぶと、その項目の最初の順に戻す", () => {
    expect(getNextSort({ sort: "dueDate", reverse: true }, "priority")).toEqual({
      sort: "priority",
      reverse: false,
    });
  });
});
