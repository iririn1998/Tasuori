import { createTask } from "@/test/createTask.ts";
import { getAncestors } from "./getAncestors.ts";

const parent = createTask(1);
const child = createTask(2, { parentTaskId: parent.id });
const grandchild = createTask(3, { parentTaskId: child.id });

describe("getAncestors", () => {
  it("近い順に親をたどる", () => {
    expect(getAncestors([parent, child, grandchild], grandchild)).toEqual([child, parent]);
    expect(getAncestors([parent, child, grandchild], parent)).toEqual([]);
  });

  it("親が削除されていれば、最上位として扱う", () => {
    expect(getAncestors([child, grandchild], child)).toEqual([]);
  });

  it("親子が循環していても、同じタスクを繰り返さない", () => {
    const first = createTask(1, { parentTaskId: "task-2" });
    const second = createTask(2, { parentTaskId: "task-1" });
    expect(getAncestors([first, second], first)).toEqual([second]);
  });
});
