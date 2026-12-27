import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "@/api/requestApi.ts";
import { createFakeTaskServer, type FakeTaskServer } from "@/test/createFakeTaskServer.ts";
import { ManualOnlineDetector } from "@/test/ManualOnlineDetector.ts";
import type { ChangedTask } from "./createSyncTracker.ts";
import { createTaskSync } from "./createTaskSync.ts";

const RETRY_TIMEOUT = { timeout: 5000 };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const openTabs = new Set<{ close: () => void }>();

afterEach(() => {
  for (const tab of openTabs) {
    tab.close();
  }
  openTabs.clear();
});

const newAccount = () => ({ userId: crypto.randomUUID(), workspaceId: crypto.randomUUID() });

// 1 つのタブを開く。open にしなければ、画面でチームを開いていないタブとして扱う
const openTab = async (
  server: FakeTaskServer,
  account: { userId: string; workspaceId: string },
  { open = true, online = true } = {},
) => {
  const onlineDetector = new ManualOnlineDetector();
  onlineDetector.setOnline(online);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rejected: ChangedTask[] = [];
  const sync = createTaskSync({
    ...account,
    api: server.api,
    queryClient,
    onlineDetector,
    onRejected: (change) => rejected.push(change),
  });
  if (open) {
    await sync.open().preload();
  }
  await sync.executor.waitForInit();
  const tab = {
    sync,
    onlineDetector,
    rejected,
    titles: () => sync.collection.toArray.map(({ title }) => title).toSorted(),
    close: () => {
      sync.dispose();
      openTabs.delete(tab);
    },
  };
  openTabs.add(tab);
  return tab;
};

type Tab = Awaited<ReturnType<typeof openTab>>;

const isLeader = (tab: Tab) => tab.sync.executor.isOfflineEnabled;

const unsentTitles = (tab: Tab) =>
  [...tab.sync.tracker.getSnapshot().unsent.values()].map(({ title }) => title);

describe("createTaskSync", () => {
  it("オフラインで作った親子は、開き直すと画面に戻り、親、子の順に送られる", async () => {
    const server = createFakeTaskServer();
    const account = newAccount();
    const first = await openTab(server, account);
    await expect.poll(() => isLeader(first)).toBe(true);
    first.onlineDetector.setOnline(false);

    first.sync.actions.addTask({ title: "親", parentTaskId: null });
    const [parent] = first.sync.collection.toArray;
    // 別々の操作として、作った時刻をずらす
    await sleep(5);
    first.sync.actions.addTask({ title: "子", parentTaskId: parent.id });
    await expect.poll(() => first.sync.executor.getPendingCount()).toBe(2);
    first.close();
    const reopened = await openTab(server, account);

    await expect.poll(() => server.requests).toEqual(["POST 親", "POST 子"]);
    await expect
      .poll(() =>
        reopened.sync.collection.toArray.map(({ displayId }) => displayId ?? "").toSorted(),
      )
      .toEqual(["TSK-1", "TSK-2"]);
    expect(reopened.sync.collection.get(parent.id)?.title).toBe("親");
  });

  it("未送信の変更を数え、送れたら数えない。開き直したときは、残っている変更も数える", async () => {
    const server = createFakeTaskServer();
    const account = newAccount();
    const first = await openTab(server, account);
    await expect.poll(() => isLeader(first)).toBe(true);
    first.onlineDetector.setOnline(false);

    first.sync.actions.addTask({ title: "未送信", parentTaskId: null });
    expect(unsentTitles(first)).toEqual(["未送信"]);
    await expect.poll(() => first.sync.executor.getPendingCount()).toBe(1);
    first.close();
    const reopened = await openTab(server, account, { online: false });

    await expect.poll(() => unsentTitles(reopened)).toEqual(["未送信"]);
    reopened.onlineDetector.setOnline(true);
    await expect.poll(() => unsentTitles(reopened)).toEqual([]);
    expect(server.rows.size).toBe(1);
  });

  it("5xx が 3 回続くと送れずにいる変更として出し、破棄すると送らずに画面から取り消す", async () => {
    const server = createFakeTaskServer();
    const tab = await openTab(server, newAccount());
    await expect.poll(() => isLeader(tab)).toBe(true);
    server.state.failure = new ApiError(503);

    tab.sync.actions.addTask({ title: "送れない", parentTaskId: null });
    for (const count of [1, 2]) {
      await expect.poll(() => server.requests.length, RETRY_TIMEOUT).toBe(count);
      expect(tab.sync.tracker.getSnapshot().failed).toBeNull();
      // 失敗を記録し終えてから、待たずに送り直す
      await sleep(20);
      tab.sync.retry();
    }
    await expect.poll(() => tab.sync.tracker.getSnapshot().failed?.title).toBe("送れない");
    tab.sync.discard();

    await expect.poll(() => tab.titles()).toEqual([]);
    expect(server.requests).toHaveLength(3);
    expect(unsentTitles(tab)).toEqual([]);
    expect(tab.sync.tracker.getSnapshot().failed).toBeNull();
    expect(tab.rejected).toEqual([]);
  });

  it("送れない変更を残したまま全件を取り直しても、画面から消えない", async () => {
    const server = createFakeTaskServer();
    const tab = await openTab(server, newAccount());
    await expect.poll(() => isLeader(tab)).toBe(true);
    server.state.failure = new ApiError(503);

    tab.sync.actions.addTask({ title: "未送信", parentTaskId: null });
    await expect.poll(() => server.requests).toEqual(["POST 未送信"]);
    await tab.sync.collection.utils.refetch();

    expect(tab.titles()).toEqual(["未送信"]);
    server.state.failure = null;
    await expect.poll(() => server.rows.size, RETRY_TIMEOUT).toBe(1);
  });

  it.each([
    ["変更を送る前に始まった", 0],
    ["変更を送った後、サーバーが保存する前に始まった", 50],
  ])("%s取得の結果が応答の後に届いても、値を古く戻さない", async (_, startAfter) => {
    const server = createFakeTaskServer();
    const [task] = server.createTask({
      id: crypto.randomUUID(),
      title: "古い名前",
      parentTaskId: null,
      sortKey: "a0",
      createdAt: new Date().toISOString(),
    });
    const tab = await openTab(server, newAccount());
    server.state.writeDelay = 200;
    server.state.listDelay = 400;

    tab.sync.actions.updateTask(task.id, { title: "新しい名前" });
    await sleep(startAfter);
    const refetching = tab.sync.collection.utils.refetch();
    await expect.poll(() => server.rows.get(task.id)?.title).toBe("新しい名前");
    await refetching;

    expect(tab.titles()).toEqual(["新しい名前"]);
  });

  it("値が変わらない更新は、送らない", async () => {
    const server = createFakeTaskServer();
    const [task] = server.createTask({
      id: crypto.randomUUID(),
      title: "設計",
      parentTaskId: null,
      sortKey: "a0",
      createdAt: new Date().toISOString(),
    });
    const tab = await openTab(server, newAccount());

    tab.sync.actions.updateTask(task.id, { title: "設計", status: "todo" });
    tab.sync.actions.updateTask(task.id, { status: "done" });

    await expect.poll(() => server.rows.get(task.id)?.status).toBe("done");
    expect(server.requests).toEqual(["PATCH "]);
  });

  it("サーバーに断られた変更は、送り直さずに画面から取り消す", async () => {
    const server = createFakeTaskServer();
    const tab = await openTab(server, newAccount());
    await expect.poll(() => isLeader(tab)).toBe(true);
    server.state.failure = new ApiError(400);

    tab.sync.actions.addTask({ title: "断られる", parentTaskId: null });

    await expect.poll(() => tab.titles()).toEqual([]);
    expect(server.requests).toEqual(["POST 断られる"]);
    expect(tab.sync.executor.getPendingCount()).toBe(0);
    expect(tab.rejected.map(({ type, title }) => [type, title])).toEqual([["insert", "断られる"]]);
    expect(unsentTitles(tab)).toEqual([]);
  });

  it("前回から残っていた変更がサーバーに断られたら、画面から取り消して知らせる", async () => {
    const server = createFakeTaskServer();
    const account = newAccount();
    const first = await openTab(server, account);
    await expect.poll(() => isLeader(first)).toBe(true);
    first.onlineDetector.setOnline(false);
    first.sync.actions.addTask({ title: "断られる", parentTaskId: null });
    await expect.poll(() => first.sync.executor.getPendingCount()).toBe(1);
    first.close();
    server.state.failure = new ApiError(400);

    const reopened = await openTab(server, account);

    await expect.poll(() => reopened.rejected.map(({ title }) => title)).toEqual(["断られる"]);
    expect(reopened.titles()).toEqual([]);
    expect(unsentTitles(reopened)).toEqual([]);
    expect(first.rejected).toEqual([]);
  });

  it("401 の変更は、画面に残して送り直す", async () => {
    const server = createFakeTaskServer();
    const tab = await openTab(server, newAccount());
    await expect.poll(() => isLeader(tab)).toBe(true);
    server.state.failure = new ApiError(401);

    tab.sync.actions.addTask({ title: "ログインし直す", parentTaskId: null });
    await expect.poll(() => server.requests).toEqual(["POST ログインし直す"]);
    expect(tab.titles()).toEqual(["ログインし直す"]);
    server.state.failure = null;

    await expect.poll(() => server.rows.size, RETRY_TIMEOUT).toBe(1);
    expect(tab.rejected).toEqual([]);
  });

  it("削除すると、削除した行を消し、最上位へ移した子を取り込む", async () => {
    const server = createFakeTaskServer();
    const base = { sortKey: "a0", createdAt: new Date().toISOString() };
    const [parent] = server.createTask({
      ...base,
      id: crypto.randomUUID(),
      title: "親",
      parentTaskId: null,
    });
    const [child] = server.createTask({
      ...base,
      id: crypto.randomUUID(),
      title: "子",
      parentTaskId: parent.id,
    });
    const tab = await openTab(server, newAccount());

    tab.sync.actions.deleteTask(parent.id);

    await expect.poll(() => server.requests).toEqual(["DELETE"]);
    await expect.poll(() => tab.sync.collection.get(child.id)?.parentTaskId).toBeNull();
    expect(tab.titles()).toEqual(["子"]);
  });

  describe("同じ利用者が同じチームを 2 つのタブで開いたとき", () => {
    it("担当のタブの未送信の変更は、ほかのタブに出ない。担当のタブを閉じると、ほかのタブが引き継いで送る", async () => {
      const server = createFakeTaskServer();
      const account = newAccount();
      const first = await openTab(server, account);
      await expect.poll(() => isLeader(first)).toBe(true);
      const second = await openTab(server, account);
      first.onlineDetector.setOnline(false);

      first.sync.actions.addTask({ title: "未送信", parentTaskId: null });
      await expect.poll(() => first.sync.executor.getPendingCount()).toBe(1);
      expect(isLeader(second)).toBe(false);
      expect(second.sync.tracker.getSnapshot().isLeader).toBe(false);
      expect(second.titles()).toEqual([]);
      expect(unsentTitles(second)).toEqual([]);
      first.close();

      await expect.poll(() => second.sync.tracker.getSnapshot().isLeader).toBe(true);
      await expect.poll(() => server.rows.size).toBe(1);
      await expect.poll(() => second.titles()).toEqual(["未送信"]);
    });

    it("担当でないタブは、送れなかった変更を 5xx でもその場で取り消す", async () => {
      const server = createFakeTaskServer();
      const account = newAccount();
      const first = await openTab(server, account);
      await expect.poll(() => isLeader(first)).toBe(true);
      const second = await openTab(server, account);
      server.state.failure = new ApiError(503);

      second.sync.actions.addTask({ title: "送れない", parentTaskId: null });

      await expect.poll(() => server.requests).toEqual(["POST 送れない"]);
      await expect.poll(() => second.titles()).toEqual([]);
      expect(second.rejected.map(({ title }) => title)).toEqual(["送れない"]);
      expect(unsentTitles(second)).toEqual([]);
    });
  });

  it("利用者が違えば、同じチームでも、それぞれのタブが担当になる", async () => {
    const server = createFakeTaskServer();
    const { workspaceId } = newAccount();
    const first = await openTab(server, { userId: "user-1", workspaceId });
    const second = await openTab(server, { userId: "user-2", workspaceId });

    await expect.poll(() => [isLeader(first), isLeader(second)]).toEqual([true, true]);
  });

  it("画面で開いていないチームの未送信の変更も、開かずに送る", async () => {
    const server = createFakeTaskServer();
    const account = newAccount();
    const first = await openTab(server, account);
    await expect.poll(() => isLeader(first)).toBe(true);
    first.onlineDetector.setOnline(false);
    first.sync.actions.addTask({ title: "未送信", parentTaskId: null });
    await expect.poll(() => first.sync.executor.getPendingCount()).toBe(1);
    first.close();

    await openTab(server, account, { open: false });

    await expect.poll(() => server.rows.size).toBe(1);
  });
});
