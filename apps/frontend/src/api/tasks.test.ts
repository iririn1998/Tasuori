import { requestApi } from "./requestApi.ts";
import { createTask, deleteTask, fetchTasks, updateTask } from "./tasks.ts";

vi.mock("./requestApi.ts", () => ({ requestApi: vi.fn() }));

const tasks = [{ id: "task-1" }];

describe("fetchTasks", () => {
  it("チームのタスクを取り、タスクの配列を返す", async () => {
    vi.mocked(requestApi).mockResolvedValue({ tasks });

    expect(await fetchTasks("workspace-1")).toEqual(tasks);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces/workspace-1/tasks");
  });
});

describe("createTask", () => {
  it("タスクを送り、保存された行を返す", async () => {
    vi.mocked(requestApi).mockResolvedValue({ tasks });
    const task = {
      id: "task-1",
      title: "設計",
      parentTaskId: null,
      sortKey: "a0",
      createdAt: "2026-12-27T01:00:00.000Z",
    };

    expect(await createTask("workspace-1", task)).toEqual(tasks);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces/workspace-1/tasks", {
      method: "POST",
      body: task,
    });
  });
});

describe("updateTask", () => {
  it("変えた項目と更新日時を送り、保存された行を返す", async () => {
    vi.mocked(requestApi).mockResolvedValue({ tasks });
    const update = { status: "done", updatedAt: "2026-12-27T01:00:00.000Z" } as const;

    expect(await updateTask("workspace-1", "task-1", update)).toEqual(tasks);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces/workspace-1/tasks/task-1", {
      method: "PATCH",
      body: update,
    });
  });
});

describe("deleteTask", () => {
  it("タスクを消し、削除した行と最上位へ移した子を返す", async () => {
    vi.mocked(requestApi).mockResolvedValue({ tasks });

    expect(await deleteTask("workspace-1", "task-1")).toEqual(tasks);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces/workspace-1/tasks/task-1", {
      method: "DELETE",
    });
  });
});
