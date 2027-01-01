import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import { createTaskSync } from "@/sync/createTaskSync.ts";
import { createFakeTaskServer, type FakeTaskServer } from "@/test/createFakeTaskServer.ts";
import { createChangeApplier } from "./applyChange.ts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const cleanups = new Set<() => void>();

afterEach(() => {
  for (const cleanup of cleanups) {
    cleanup();
  }
  cleanups.clear();
});

const LATER = "2026-12-01T00:00:00.000Z";

const addTask = (server: FakeTaskServer, title: string) => {
  const [task] = server.createTask({
    id: crypto.randomUUID(),
    title,
    parentTaskId: null,
    sortKey: "a0",
    createdAt: LATER,
  });
  return task;
};

// 他の人が、サーバーのタスクを変える
const changeTask = (
  server: FakeTaskServer,
  id: string,
  changes: { title?: string; estimate?: number },
) => {
  const task = server.rows.get(id);
  if (task) {
    server.rows.set(id, { ...task, ...changes });
  }
};

const openTeam = (server: FakeTaskServer) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const workspaceId = crypto.randomUUID();
  const sync = createTaskSync({
    userId: crypto.randomUUID(),
    workspaceId,
    api: server.api,
    queryClient,
  });
  const applier = createChangeApplier(queryClient);
  cleanups.add(() => {
    applier.dispose();
    sync.dispose();
  });
  // 画面に出た値を、変わるたびに残す
  const seen: string[] = [];
  const collection = sync.open();
  collection.subscribeChanges((changes) => {
    seen.push(...changes.map(({ value }) => value.title));
  });
  return {
    sync,
    collection,
    seen,
    notify: () => applier.applyChange({ type: "changed", workspaceId, target: "tasks" }),
  };
};

describe("タスクの通知", () => {
  it("他の人の作成・更新・削除を、すぐに画面へ反映する", async () => {
    const server = createFakeTaskServer();
    const { collection, notify } = openTeam(server);
    await collection.preload();
    const titles = () => collection.toArray.map(({ title }) => title);

    const task = addTask(server, "設計");
    notify();
    await expect.poll(titles).toEqual(["設計"]);

    changeTask(server, task.id, { title: "設計の見直し" });
    notify();
    await expect.poll(titles).toEqual(["設計の見直し"]);

    await server.api.deleteTask("", task.id);
    notify();
    await expect.poll(titles).toEqual([]);
  });

  it("最初の取得の途中で届いても、変更の後の値になる", async () => {
    const server = createFakeTaskServer();
    server.state.listDelay = 200;
    const task = addTask(server, "前");
    const { collection, notify } = openTeam(server);
    await sleep(50);

    changeTask(server, task.id, { title: "後" });
    notify();
    await collection.preload();
    expect(collection.get(task.id)?.title).toBe("前");

    await expect.poll(() => collection.get(task.id)?.title).toBe("後");
  });

  it("取得が 300 ミリ秒より遅いまま通知が続いても、画面を更新し続け、最後の値になる", async () => {
    const server = createFakeTaskServer();
    server.state.listDelay = 400;
    const task = addTask(server, "0");
    const { collection, seen, notify } = openTeam(server);
    await collection.preload();

    for (let i = 1; i <= 12; i++) {
      changeTask(server, task.id, { title: String(i) });
      notify();
      await sleep(200);
    }

    expect(seen.length).toBeGreaterThan(3);
    await expect.poll(() => collection.get(task.id)?.title, { timeout: 3000 }).toBe("12");
  });

  it("自分の編集と重なっても、画面を古い値に戻さず、他の人の変更と両方残す", async () => {
    const server = createFakeTaskServer();
    server.state.listDelay = 150;
    server.state.writeDelay = 100;
    const task = addTask(server, "0");
    const { sync, collection, seen, notify } = openTeam(server);
    await collection.preload();
    await expect.poll(() => sync.executor.isOfflineEnabled).toBe(true);
    seen.length = 0;

    changeTask(server, task.id, { estimate: 5 });
    for (let i = 1; i <= 8; i++) {
      sync.actions.updateTask(task.id, { title: String(i) });
      notify();
      await sleep(80);
    }

    await expect.poll(() => server.rows.get(task.id)?.title, { timeout: 5000 }).toBe("8");
    await sleep(600);
    expect(collection.get(task.id)).toMatchObject({ title: "8", estimate: 5 });
    const order = seen.map(Number);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
  });
});
