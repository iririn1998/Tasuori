import { act } from "react";
import { useAuth } from "@clerk/react";
import { presenceStore } from "@/realtime/presenceStore.ts";
import { renderHook } from "@/test/renderHook.ts";
import type { Workspace } from "@/types/workspace.ts";
import { useViewers } from "./useViewers.ts";

vi.mock("@clerk/react", () => ({ useAuth: vi.fn() }));

const workspace: Workspace = {
  id: "workspace-1",
  name: "制作チーム",
  idPrefix: "TSK",
  members: ["me", "tanaka", "sato"].map((id) => ({ id, name: id, imageUrl: "" })),
  tasks: [],
};

const render = (taskId?: string) => {
  const result = renderHook(() => useViewers(workspace, taskId));
  return () => result.current.map(({ id }) => id);
};

const receive = (viewers: [string, string | null][], workspaceId = workspace.id) =>
  act(() =>
    presenceStore.set({
      type: "presence",
      workspaceId,
      viewers: viewers.map(([userId, taskId]) => ({ userId, taskId })),
    }),
  );

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({ userId: "me" } as ReturnType<typeof useAuth>);
});

afterEach(() => {
  act(() => presenceStore.clear());
});

describe("useViewers", () => {
  it("自分を除き、同じ人は 1 人にまとめて、メンバーの並び順で返す", () => {
    const getIds = render();
    expect(getIds()).toEqual([]);

    receive([
      ["sato", null],
      ["me", null],
      ["tanaka", "task-1"],
      ["tanaka", "task-2"],
    ]);

    expect(getIds()).toEqual(["tanaka", "sato"]);
  });

  it("タスクを渡すと、同じタスクを開いている人だけを返す", () => {
    const getIds = render("task-1");

    receive([
      ["sato", null],
      ["tanaka", "task-2"],
      ["tanaka", "task-1"],
    ]);

    expect(getIds()).toEqual(["tanaka"]);
  });

  it("メンバーの一覧にない人と、別のチームを開いている人は返さない", () => {
    const getIds = render();

    receive([["unknown", null]]);
    expect(getIds()).toEqual([]);
    receive([["tanaka", null]], "workspace-2");
    expect(getIds()).toEqual([]);
  });

  it("接続が切れて一覧が空になったら、誰も返さない", () => {
    const getIds = render();
    receive([["tanaka", null]]);
    expect(getIds()).toEqual(["tanaka"]);

    act(() => presenceStore.clear());

    expect(getIds()).toEqual([]);
  });
});
