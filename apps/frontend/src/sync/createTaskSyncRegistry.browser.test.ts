import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "@/api/requestApi.ts";
import { createFakeTaskServer, type FakeTaskServer } from "@/test/createFakeTaskServer.ts";
import { leaveUnsentChange } from "@/test/leaveUnsentChange.ts";
import type { ChangedTask } from "./createSyncTracker.ts";
import { createTaskSyncRegistry } from "./createTaskSyncRegistry.ts";
import { countOutboxes } from "./outbox.ts";

const registries = new Set<{ dispose: () => void }>();

afterEach(() => {
  for (const registry of registries) {
    registry.dispose();
  }
  registries.clear();
});

// memberIds にあるチームに所属しているとして、利用者の同期をまとめて持つ
const openRegistry = (server: FakeTaskServer, userId: string, memberIds: Set<string>) => {
  const rejected: ChangedTask[] = [];
  const notices = { teamLeft: 0 };
  const registry = createTaskSyncRegistry({
    userId,
    api: server.api,
    queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    isMember: async (workspaceId) => memberIds.has(workspaceId),
  });
  registry.setListeners({
    onRejected: (change) => rejected.push(change),
    onTeamLeft: () => {
      notices.teamLeft += 1;
    },
  });
  registries.add(registry);
  return { registry, rejected, notices };
};

const openTeam = async (registry: ReturnType<typeof openRegistry>["registry"], id: string) => {
  registry.applyWorkspaceIds([id]);
  const sync = registry.get(id);
  await sync.open().preload();
  await expect.poll(() => sync.executor.isOfflineEnabled).toBe(true);
  return sync;
};

describe("createTaskSyncRegistry", () => {
  it("前回から残っていた変更は、所属しているチームなら送り、外れたチームなら消して知らせる", async () => {
    const server = createFakeTaskServer();
    const userId = crypto.randomUUID();
    const [keptId, leftId] = [crypto.randomUUID(), crypto.randomUUID()];
    await leaveUnsentChange(server, { userId, workspaceId: keptId }, "残る");
    await leaveUnsentChange(server, { userId, workspaceId: leftId }, "消える");
    const { registry, notices } = openRegistry(server, userId, new Set([keptId]));

    registry.applyWorkspaceIds([keptId]);

    await expect.poll(() => server.requests).toEqual(["POST 残る"]);
    await expect.poll(() => notices.teamLeft).toBe(1);
    await expect.poll(() => countOutboxes(userId)).toBe(0);
  });

  it("開いている間にチームから外れたら、同期を止め、未送信の変更を消して知らせる", async () => {
    const server = createFakeTaskServer();
    const userId = crypto.randomUUID();
    const workspaceId = crypto.randomUUID();
    const { registry, rejected, notices } = openRegistry(server, userId, new Set([workspaceId]));
    const sync = await openTeam(registry, workspaceId);
    server.state.failure = new ApiError(503);
    sync.actions.addTask({ title: "送れない", parentTaskId: null });
    await expect.poll(() => countOutboxes(userId)).toBe(1);

    registry.applyWorkspaceIds([]);

    await expect.poll(() => notices.teamLeft).toBe(1);
    expect(sync.executor.isOfflineEnabled).toBe(false);
    expect(await countOutboxes(userId)).toBe(0);
    expect(rejected).toEqual([]);
  });

  it("変更が 404 になり、チームから外れていたら、変更を取り消して、外れたことだけを知らせる", async () => {
    const server = createFakeTaskServer();
    const userId = crypto.randomUUID();
    const workspaceId = crypto.randomUUID();
    const memberIds = new Set([workspaceId]);
    const { registry, rejected, notices } = openRegistry(server, userId, memberIds);
    const sync = await openTeam(registry, workspaceId);
    memberIds.delete(workspaceId);
    server.state.failure = new ApiError(404);

    sync.actions.addTask({ title: "外れた", parentTaskId: null });

    await expect.poll(() => sync.collection.toArray).toEqual([]);
    expect(server.requests).toEqual(["POST 外れた"]);
    expect(sync.tracker.getSnapshot().unsent.size).toBe(0);
    // 取り直した一覧に、外れたチームがないとき
    registry.applyWorkspaceIds([]);
    await expect.poll(() => notices.teamLeft).toBe(1);
    expect(rejected).toEqual([]);
  });

  it("変更が 404 になっても、チームに所属していれば、断られた変更として知らせる", async () => {
    const server = createFakeTaskServer();
    const userId = crypto.randomUUID();
    const workspaceId = crypto.randomUUID();
    const { registry, rejected, notices } = openRegistry(server, userId, new Set([workspaceId]));
    const sync = await openTeam(registry, workspaceId);
    server.state.failure = new ApiError(404);

    sync.actions.addTask({ title: "見つからない", parentTaskId: null });

    await expect.poll(() => rejected.map(({ title }) => title)).toEqual(["見つからない"]);
    expect(sync.collection.toArray).toEqual([]);
    expect(notices.teamLeft).toBe(0);
  });
});
