import { createTask } from "@/test/createTask.ts";
import { buildTaskTree } from "./buildTaskTree.ts";

describe("buildTaskTree", () => {
  it("渡した順のまま、親・子・孫を入れ子にする", () => {
    const parent = createTask(1);
    const child = createTask(2, { parentTaskId: parent.id });
    const grandchild = createTask(3, { parentTaskId: child.id });
    const sibling = createTask(4, { parentTaskId: parent.id });

    expect(buildTaskTree([sibling, grandchild, parent, child])).toEqual([
      {
        task: parent,
        children: [
          { task: sibling, children: [] },
          { task: child, children: [{ task: grandchild, children: [] }] },
        ],
      },
    ]);
  });

  it("親が含まれていないタスクは、最上位に置いて子を残す", () => {
    const child = createTask(2, { parentTaskId: "task-1" });
    const grandchild = createTask(3, { parentTaskId: child.id });

    expect(buildTaskTree([child, grandchild])).toEqual([
      { task: child, children: [{ task: grandchild, children: [] }] },
    ]);
  });
});
