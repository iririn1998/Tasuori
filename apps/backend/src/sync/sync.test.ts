import { HocuspocusProvider } from "@hocuspocus/provider";
import {
  SYNC_CLOSE_REASONS,
  SYNC_PATH,
  type SyncServerMessage,
  mainDocumentName,
  taskDocumentName,
} from "@tasuori/shared";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { WebSocket } from "ws";
import * as Y from "yjs";
import { uuidv7 } from "../lib/uuid.ts";
import { type BackendServer, createBackendServer } from "../server.ts";
import {
  TEST_ORIGIN,
  TestBrowser,
  type TestDeps,
  createTestDeps,
  createWorkspace,
  signUpVerified,
} from "../test/harness.ts";

// 同期サーバー（仕様書 08 / 09 / 10 主な受入条件の 同時編集・採番と再試行・保存確認・脱退と除名）
// 実際に HTTP サーバーを起動し、Hocuspocus のプロバイダーで WebSocket 接続して確かめる。

let deps: TestDeps;
let closeDeps: () => Promise<void>;
let backend: BackendServer;
let port: number;
const providers: HocuspocusProvider[] = [];

beforeEach(async () => {
  ({ deps, close: closeDeps } = await createTestDeps());
  backend = createBackendServer(deps, { debounce: 20, maxDebounce: 100, storeRetryMs: 50 });
  ({ port } = await backend.listen(0, "127.0.0.1"));
});

afterEach(async () => {
  for (const provider of providers.splice(0)) provider.destroy();
  await backend.close();
  await closeDeps();
});

const context = () => ({
  ...deps,
  browser: () => new TestBrowser((path, init) => backend.app.request(path, init)),
});

const waitFor = async (condition: () => boolean, message: string, timeoutMs = 5000) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) throw new Error(`timed out: ${message}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

type Client = {
  provider: HocuspocusProvider;
  doc: Y.Doc;
  messages: SyncServerMessage[];
  closeReasons: string[];
  authFailures: string[];
};

const connect = (cookie: string, name: string, doc = new Y.Doc()): Client => {
  const client: Client = {
    provider: undefined!,
    doc,
    messages: [],
    closeReasons: [],
    authFailures: [],
  };
  const WebSocketWithCookie = class extends WebSocket {
    constructor(url: string) {
      super(url, { headers: { Cookie: cookie, Origin: TEST_ORIGIN } });
    }
  };
  client.provider = new HocuspocusProvider({
    url: `ws://127.0.0.1:${port}${SYNC_PATH}`,
    WebSocketPolyfill: WebSocketWithCookie,
    name,
    document: doc,
    token: "cookie",
    onStateless: ({ payload }) => client.messages.push(JSON.parse(payload)),
    onClose: ({ event }) => client.closeReasons.push(event.reason),
    onAuthenticationFailed: ({ reason }) => client.authFailures.push(reason),
  });
  providers.push(client.provider);
  return client;
};

const synced = (client: Client) => waitFor(() => client.provider.isSynced, "provider synced");

const tasksOf = (doc: Y.Doc) => doc.getMap<Y.Map<unknown>>("tasks");

/** 名前だけで作成したタスク（端末側で行う操作） */
const createTask = (
  doc: Y.Doc,
  userId: string,
  title: string,
  fields: Record<string, unknown> = {},
) => {
  const id = uuidv7();
  const now = new Date().toISOString();
  doc.transact(() => {
    const task = new Y.Map<unknown>();
    tasksOf(doc).set(id, task);
    for (const [key, value] of Object.entries({
      id,
      title,
      status: "todo",
      priority: "none",
      assigneeId: null,
      dueDate: null,
      estimate: null,
      parentTaskId: null,
      sortKey: "a0",
      createdAt: now,
      updatedAt: now,
      createdBy: userId,
      updatedBy: userId,
      deletedAt: null,
      ...fields,
    })) {
      task.set(key, value);
    }
    task.set("tagIds", new Y.Map());
  });
  return id;
};

const displayIdOf = (doc: Y.Doc, taskId: string) => tasksOf(doc).get(taskId)?.get("displayId");

const setup = async () => {
  const ctx = context();
  const owner = await signUpVerified(ctx);
  const workspace = await createWorkspace(owner.browser, "制作チーム", "TSK");
  return { ctx, owner, workspace, mainName: mainDocumentName(workspace.id) };
};

describe("接続時の確認", () => {
  const rawConnect = (headers: Record<string, string>) =>
    new Promise<number>((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}${SYNC_PATH}`, { headers });
      ws.on("unexpected-response", (_request, response) => {
        resolve(response.statusCode ?? 0);
        ws.terminate();
      });
      ws.on("open", () => {
        resolve(101);
        ws.close();
      });
      ws.on("error", () => {});
    });

  it("セッションがない・接続元が違う接続は拒否する", async () => {
    const { owner } = await setup();
    expect(await rawConnect({ Origin: TEST_ORIGIN })).toBe(401);
    expect(
      await rawConnect({ Origin: "https://evil.example", Cookie: owner.browser.cookieHeader }),
    ).toBe(403);
    expect(await rawConnect({ Cookie: owner.browser.cookieHeader })).toBe(403);
    expect(await rawConnect({ Origin: TEST_ORIGIN, Cookie: owner.browser.cookieHeader })).toBe(101);
  });

  it("所属していないチームの文書は開けない", async () => {
    const { ctx, mainName } = await setup();
    const stranger = await signUpVerified(ctx);
    const client = connect(stranger.browser.cookieHeader, mainName);
    await waitFor(() => client.authFailures.length > 0, "authentication failure");
    expect(client.authFailures[0]).toBe(SYNC_CLOSE_REASONS.forbidden);
  });
});

describe("採番と保存確認", () => {
  it("2 端末でオフライン作成後に再接続しても番号は重複せず、保存結果が届く", async () => {
    const { ctx, owner, workspace, mainName } = await setup();
    const member = await signUpVerified(ctx);
    await owner.browser.post(`/api/workspaces/${workspace.id}/invitations`, {
      email: member.email,
    });
    await member.browser.post(`/api/invitations/${deps.mailer.lastToken(member.email)}/accept`);

    // それぞれの端末でオフラインのまま作成してから接続する
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    const a1 = createTask(docA, owner.userId, "ログイン機能の実装");
    const b1 = createTask(docB, member.userId, "テスト用データの準備");
    const a2 = createTask(docA, owner.userId, "ログイン画面の作成", { parentTaskId: a1 });

    const clientA = connect(owner.browser.cookieHeader, mainName, docA);
    const clientB = connect(member.browser.cookieHeader, mainName, docB);
    await Promise.all([synced(clientA), synced(clientB)]);
    await waitFor(
      () => [a1, a2, b1].every((id) => displayIdOf(docA, id) && displayIdOf(docB, id)),
      "display ids assigned",
    );

    const ids = [a1, a2, b1].map((id) => displayIdOf(docA, id));
    expect(new Set(ids).size).toBe(3);
    expect([...ids].sort((x, y) => String(x).localeCompare(String(y)))).toEqual([
      "TSK-1",
      "TSK-2",
      "TSK-3",
    ]);
    expect([a1, a2, b1].map((id) => displayIdOf(docB, id))).toEqual(ids);
    expect(tasksOf(docB).get(a2)?.get("parentTaskId")).toBe(a1);

    // 保存結果の状態ベクトルに、自端末の変更が含まれている
    await waitFor(
      () =>
        clientA.messages.some(
          (message) =>
            message.type === "saved" &&
            (Y.decodeStateVector(Buffer.from(message.stateVector, "base64")).get(docA.clientID) ??
              0) > 0,
        ),
      "saved message including client A changes",
    );
    // 保存日時は端末の作成日時とは別にサーバーが記録する
    await waitFor(() => typeof tasksOf(docA).get(a1)?.get("savedAt") === "string", "savedAt");
  });

  it("同じ内部 ID のタスクを送り直しても表示 ID は変わらない。接頭辞変更後も発行済み ID は維持する", async () => {
    const { owner, workspace, mainName } = await setup();
    const doc = new Y.Doc();
    const first = createTask(doc, owner.userId, "最初のタスク");
    const client = connect(owner.browser.cookieHeader, mainName, doc);
    await synced(client);
    await waitFor(() => displayIdOf(doc, first) === "TSK-1", "TSK-1");

    // 別の端末が同じ UUID のタスクを丸ごと送り直す（再送）
    const resendDoc = new Y.Doc();
    resendDoc.transact(() => {
      const task = new Y.Map<unknown>();
      tasksOf(resendDoc).set(first, task);
      task.set("id", first);
      task.set("title", "最初のタスク");
      task.set("displayId", "TSK-999");
    });
    const resend = connect(owner.browser.cookieHeader, mainName, resendDoc);
    await synced(resend);
    await waitFor(() => displayIdOf(resendDoc, first) === "TSK-1", "resent task keeps TSK-1");

    expect(
      (await owner.browser.patch(`/api/workspaces/${workspace.id}`, { prefix: "DEV" })).status,
    ).toBe(200);
    const second = createTask(doc, owner.userId, "接頭辞変更後のタスク");
    await waitFor(() => displayIdOf(doc, second) === "DEV-2", "DEV-2");
    expect(displayIdOf(doc, first)).toBe("TSK-1");
  });

  it("保存済みの範囲は、接続した端末にも知らせる", async () => {
    const { owner, mainName } = await setup();
    const doc = new Y.Doc();
    createTask(doc, owner.userId, "タスク");
    const first = connect(owner.browser.cookieHeader, mainName, doc);
    await synced(first);
    await waitFor(() => first.messages.some((m) => m.type === "saved"), "first saved");
    first.provider.destroy();
    await waitFor(() => backend.sync.hocuspocus.getDocumentsCount() === 0, "document unloaded");

    // 再接続した端末には、変更がなくても保存済みの状態ベクトルが届く
    const again = connect(owner.browser.cookieHeader, mainName, doc);
    await synced(again);
    await waitFor(() => again.messages.some((m) => m.type === "saved"), "saved on connect");
    const saved = again.messages.find((m) => m.type === "saved");
    expect(
      saved?.type === "saved" &&
        Y.decodeStateVector(Buffer.from(saved.stateVector, "base64")).get(doc.clientID),
    ).toBeGreaterThan(0);
  });
});

describe("同時編集と検証", () => {
  it("別々の属性の変更や別タグの追加は両方残る", async () => {
    const { ctx, owner, workspace, mainName } = await setup();
    const member = await signUpVerified(ctx);
    await owner.browser.post(`/api/workspaces/${workspace.id}/invitations`, {
      email: member.email,
    });
    await member.browser.post(`/api/invitations/${deps.mailer.lastToken(member.email)}/accept`);

    const clientA = connect(owner.browser.cookieHeader, mainName);
    const clientB = connect(member.browser.cookieHeader, mainName);
    await Promise.all([synced(clientA), synced(clientB)]);

    const tagA = uuidv7();
    const tagB = uuidv7();
    const taskId = createTask(clientA.doc, owner.userId, "共同編集");
    clientA.doc.transact(() => {
      for (const [id, name] of [
        [tagA, "認証"],
        [tagB, "画面"],
      ] as const) {
        const tag = new Y.Map<unknown>();
        clientA.doc.getMap("tags").set(id, tag);
        tag.set("id", id);
        tag.set("name", name);
        tag.set("color", "#1F6F5C");
      }
    });
    await waitFor(
      () => tasksOf(clientB.doc).has(taskId) && clientB.doc.getMap("tags").size === 2,
      "B received",
    );

    // 同じタスクの別々の属性・別々のタグを同時に変更する
    const taskA = tasksOf(clientA.doc).get(taskId)!;
    const taskB = tasksOf(clientB.doc).get(taskId)!;
    taskA.set("status", "in_progress");
    (taskA.get("tagIds") as Y.Map<boolean>).set(tagA, true);
    taskB.set("priority", "high");
    (taskB.get("tagIds") as Y.Map<boolean>).set(tagB, true);

    for (const doc of [clientA.doc, clientB.doc]) {
      await waitFor(() => {
        const task = tasksOf(doc).get(taskId)!;
        const tags = task.get("tagIds") as Y.Map<boolean>;
        return (
          task.get("status") === "in_progress" && task.get("priority") === "high" && tags.size === 2
        );
      }, "both changes merged");
    }
  });

  it("不正な型・参照先・サーバーが確定する項目への変更は直される", async () => {
    const { ctx, owner, mainName } = await setup();
    const stranger = await signUpVerified(ctx);
    const client = connect(owner.browser.cookieHeader, mainName);
    await synced(client);
    const taskId = createTask(client.doc, owner.userId, "検証");
    await waitFor(() => displayIdOf(client.doc, taskId) === "TSK-1", "numbered");

    const task = tasksOf(client.doc).get(taskId)!;
    client.doc.transact(() => {
      task.set("status", "unknown");
      task.set("estimate", 1.5);
      task.set("displayId", "HACK-1");
      task.set("assigneeId", stranger.userId);
      task.set("parentTaskId", uuidv7());
      task.set("title", "   ");
    });
    await waitFor(
      () =>
        task.get("status") === "todo" &&
        task.get("estimate") === null &&
        task.get("displayId") === "TSK-1" &&
        task.get("assigneeId") === null &&
        task.get("parentTaskId") === null &&
        task.get("title") === "検証",
      "repaired",
    );
  });
});

describe("権限失効", () => {
  it("除名すると接続中の端末はそのチームにアクセスできず、担当タスクは未割当に戻る", async () => {
    const { ctx, owner, workspace, mainName } = await setup();
    const member = await signUpVerified(ctx);
    await owner.browser.post(`/api/workspaces/${workspace.id}/invitations`, {
      email: member.email,
    });
    await member.browser.post(`/api/invitations/${deps.mailer.lastToken(member.email)}/accept`);
    const otherWorkspace = await createWorkspace(member.browser, "個人", "ME");

    const ownerClient = connect(owner.browser.cookieHeader, mainName);
    const memberClient = connect(member.browser.cookieHeader, mainName);
    const memberOther = connect(member.browser.cookieHeader, mainDocumentName(otherWorkspace.id));
    const taskId = uuidv7();
    const memberBody = connect(member.browser.cookieHeader, taskDocumentName(workspace.id, taskId));
    await Promise.all([
      synced(ownerClient),
      synced(memberClient),
      synced(memberOther),
      synced(memberBody),
    ]);

    const assigned = createTask(ownerClient.doc, owner.userId, "担当タスク", {
      assigneeId: member.userId,
    });
    await waitFor(
      () => tasksOf(memberClient.doc).get(assigned)?.get("assigneeId") === member.userId,
      "assigned",
    );

    const removed = await owner.browser.delete(
      `/api/workspaces/${workspace.id}/members/${member.userId}`,
    );
    expect(removed.status).toBe(204);

    await waitFor(
      () =>
        memberClient.closeReasons.includes(SYNC_CLOSE_REASONS.membershipRevoked) &&
        memberBody.closeReasons.includes(SYNC_CLOSE_REASONS.membershipRevoked),
      "member connections closed",
    );
    await waitFor(
      () => tasksOf(ownerClient.doc).get(assigned)?.get("assigneeId") === null,
      "unassigned",
    );
    expect(tasksOf(ownerClient.doc).get(assigned)?.get("title")).toBe("担当タスク");

    // 他のチームは引き続き使える
    expect(memberOther.closeReasons).toEqual([]);
    createTask(memberOther.doc, member.userId, "個人のタスク");
    await waitFor(
      () => [...tasksOf(memberOther.doc).values()].some((task) => task.get("displayId") === "ME-1"),
      "other workspace still syncs",
    );

    // 再接続しても拒否される
    const retry = connect(member.browser.cookieHeader, mainName);
    await waitFor(() => retry.authFailures.length > 0, "rejected after removal");
  });

  it("ログアウトするとそのセッションの同期接続を切る", async () => {
    const { owner, mainName } = await setup();
    const cookie = owner.browser.cookieHeader;
    const client = connect(cookie, mainName);
    await synced(client);
    expect((await owner.browser.post("/api/auth/logout")).status).toBe(204);
    await waitFor(
      () => !client.provider.isSynced || client.closeReasons.length > 0,
      "disconnected",
    );
    await waitFor(() => backend.sync.hocuspocus.getConnectionsCount() === 0, "no connections");
  });

  it("チームを削除すると、そのチームの接続を切る", async () => {
    const { owner, workspace, mainName } = await setup();
    const client = connect(owner.browser.cookieHeader, mainName);
    await synced(client);
    createTask(client.doc, owner.userId, "削除されるタスク");
    const res = await owner.browser.delete(`/api/workspaces/${workspace.id}`, {
      confirmName: workspace.name,
    });
    expect(res.status).toBe(204);
    await waitFor(
      () => client.closeReasons.includes(SYNC_CLOSE_REASONS.workspaceDeleted),
      "closed",
    );
    await waitFor(
      () => backend.sync.hocuspocus.getDocumentsCount() === 0,
      "document unloaded without error",
    );
  });
});
