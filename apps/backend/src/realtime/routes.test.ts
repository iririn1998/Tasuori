import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createClerkClient } from "@clerk/backend";
import { serve } from "@hono/node-server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSocket, type ClientOptions } from "ws";
import { workspaceMembers, workspaces } from "../db/schema.ts";
import { createTestApp, requestAs } from "../testing/app.ts";
import { useTestDatabase } from "../testing/database.ts";
import { createSessionToken, JWT_TEMPLATE_CATEGORY, TEST_APP_ORIGIN } from "../testing/session.ts";
import { createHub } from "./hub.ts";
import { createWebSocketServer } from "./server.ts";

vi.mock("@clerk/backend", { spy: true });

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const db = useTestDatabase();
const hub = createHub();
const app = createTestApp(db, { hub });
const webSocketServer = createWebSocketServer();
const server = serve({
  fetch: app.fetch,
  port: 0,
  websocket: { server: webSocketServer },
});
await once(server, "listening");
const clerkClient = vi.mocked(createClerkClient).mock.results[0].value as ReturnType<
  typeof createClerkClient
>;

const open = (options: ClientOptions = {}) => {
  const { port } = server.address() as AddressInfo;
  return new WebSocket(`ws://localhost:${port}/api/realtime`, {
    origin: TEST_APP_ORIGIN,
    ...options,
  });
};

const connect = async (options?: ClientOptions) => {
  const socket = open(options);
  const messages: unknown[] = [];
  socket.on("message", (data: Buffer) => messages.push(JSON.parse(data.toString())));
  const closed = new Promise<number>((resolve) => {
    socket.on("close", resolve);
  });
  await once(socket, "open");
  return {
    socket,
    messages,
    closed,
    auth: (token: string) => socket.send(JSON.stringify({ type: "auth", token })),
  };
};

const connectAs = async (userId: string, options?: ClientOptions) => {
  const client = await connect(options);
  client.auth(createSessionToken(userId));
  await once(client.socket, "message");
  return client;
};

type Client = Awaited<ReturnType<typeof connect>>;

// サーバーが、これまでに送ったものを読み終えるまで待つ
const flush = async ({ socket }: Client) => {
  socket.ping();
  await once(socket, "pong");
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
});

afterEach(async () => {
  const sockets = [...webSocketServer.clients];
  await Promise.all(
    sockets.map((socket) => {
      const closed = once(socket, "close");
      socket.terminate();
      return closed;
    }),
  );
  vi.useRealTimers();
  vi.restoreAllMocks();
});

afterAll(() => {
  server.close();
});

describe("接続", () => {
  it.each([
    ["違う", "https://example.com"],
    ["ない", undefined],
  ])("Origin が%sと、403 で断る", async (_, origin) => {
    const socket = open({ origin });
    const [request, response] = await once(socket, "unexpected-response");

    expect(response.statusCode).toBe(403);
    request.destroy();
  });

  it("切れたら、通知の相手から外す", async () => {
    const remove = vi.fn();
    vi.spyOn(hub, "add").mockReturnValueOnce(remove);
    const client = await connectAs("user_me");
    expect(remove).not.toHaveBeenCalled();

    client.socket.close();
    await client.closed;

    await vi.waitFor(() => expect(remove).toHaveBeenCalledOnce());
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("ログインの確認", () => {
  it("正しいトークンなら ready を返し、その人への通知を届ける", async () => {
    const client = await connectAs("user_me");
    const changed = { type: "changed", workspaceId: "workspace", target: "tasks" } as const;

    hub.send(["user_other"], changed);
    hub.send(["user_me"], changed);
    await flush(client);

    expect(client.messages).toEqual([{ type: "ready" }, changed]);
  });

  it.each([
    ["壊れた", "broken"],
    ["ヘッダーに使えない文字を含む", "あ\n"],
    ["別のオリジン向けの", createSessionToken("user_me", "https://example.com")],
    ["pending の", createSessionToken("user_me", undefined, { status: "pending" })],
    [
      "JWT テンプレートの",
      createSessionToken("user_me", undefined, { category: JWT_TEMPLATE_CATEGORY }),
    ],
  ])("%sトークンなら、4401 で切る", async (_, token) => {
    const client = await connect();
    client.auth(token);

    expect(await client.closed).toBe(4401);
    expect(client.messages).toEqual([]);
  });

  it("5 秒以内にトークンが届かなければ、4401 で切る", async () => {
    const client = await connect();

    vi.advanceTimersByTime(5 * SECOND - 1);
    await flush(client);
    expect(client.socket.readyState).toBe(WebSocket.OPEN);
    vi.advanceTimersByTime(1);

    expect(await client.closed).toBe(4401);
  });

  it("古いトークンの確認が後から終わっても、新しいトークンでつながったままにする", async () => {
    const { authenticateRequest } = clerkClient;
    let finishOld = () => {};
    const verify = vi
      .spyOn(clerkClient, "authenticateRequest")
      .mockImplementationOnce(async (...args) => {
        await new Promise<void>((resolve) => {
          finishOld = resolve;
        });
        return authenticateRequest(...args);
      });
    const client = await connect();

    client.auth("expired");
    client.auth(createSessionToken("user_me"));
    await once(client.socket, "message");
    finishOld();
    await verify.mock.results[0].value;
    await flush(client);

    expect(client.socket.readyState).toBe(WebSocket.OPEN);
    expect(client.messages).toEqual([{ type: "ready" }]);
  });

  it("確かめる処理が失敗したら、ログに残して 1011 で切る", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(clerkClient, "authenticateRequest").mockRejectedValueOnce(new Error("network"));
    const client = await connect();

    client.auth(createSessionToken("user_me"));

    expect(await client.closed).toBe(1011);
    expect(consoleError).toHaveBeenCalledOnce();
  });

  it("古いトークンの確認が後から失敗しても、ログに残すだけで、つながったままにする", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    let failOld = () => {};
    vi.spyOn(clerkClient, "authenticateRequest").mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          failOld = () => reject(new Error("network"));
        }),
    );
    const client = await connect();

    client.auth("expired");
    client.auth(createSessionToken("user_me"));
    await once(client.socket, "message");
    failOld();
    await vi.waitFor(() => expect(consoleError).toHaveBeenCalledOnce());
    await flush(client);

    expect(client.socket.readyState).toBe(WebSocket.OPEN);
    expect(client.messages).toEqual([{ type: "ready" }]);
  });

  it("確かめている間に切れたら、通知の相手に加えない", async () => {
    const add = vi.spyOn(hub, "add");
    const client = await connect();
    const [socket] = webSocketServer.clients;
    socket.on("message", () => socket.terminate());

    client.auth(createSessionToken("user_me"));
    await client.closed;
    await connectAs("user_other");

    expect(add).toHaveBeenCalledExactlyOnceWith("user_other", expect.anything());
  });
});

describe("ログインの確かめ直し", () => {
  // サーバーの応答がないので、期限が延びたことで確かめ終わりを知る
  const reauth = async (client: Client, token: string) => {
    const setTimer = vi.spyOn(globalThis, "setTimeout");
    client.auth(token);
    await vi.waitFor(() =>
      expect(setTimer).toHaveBeenCalledWith(expect.any(Function), 15 * MINUTE),
    );
  };

  // ping に応答しながら、時間を進める
  const advance = async (client: Client, ms: number) => {
    const [socket] = webSocketServer.clients;
    for (let elapsed = 0; elapsed < ms; elapsed += 30 * SECOND) {
      const pong = once(socket, "pong");
      vi.advanceTimersByTime(30 * SECOND);
      await Promise.race([pong, client.closed]);
    }
  };

  it("送り直しには ready を返さず、期限を 15 分延ばす", async () => {
    const client = await connectAs("user_me");

    await advance(client, 10 * MINUTE);
    await reauth(client, createSessionToken("user_me"));
    await advance(client, 14 * MINUTE);

    expect(client.socket.readyState).toBe(WebSocket.OPEN);
    expect(
      client.messages.filter((message) => (message as { type: string }).type === "ready"),
    ).toEqual([{ type: "ready" }]);
  });

  it("15 分届かなければ、4401 で切る", async () => {
    const client = await connectAs("user_me");

    await advance(client, 14 * MINUTE);
    expect(client.socket.readyState).toBe(WebSocket.OPEN);
    await advance(client, MINUTE);

    expect(await client.closed).toBe(4401);
  });

  it("別の利用者のトークンなら、4401 で切る", async () => {
    const client = await connectAs("user_me");

    client.auth(createSessionToken("user_other"));

    expect(await client.closed).toBe(4401);
  });
});

describe("メッセージの形", () => {
  it("知らない type は、トークンとして確かめずに無視する", async () => {
    const authenticateRequest = vi.spyOn(clerkClient, "authenticateRequest");
    const client = await connectAs("user_me");

    client.socket.send(JSON.stringify({ type: "unknown" }));
    await flush(client);

    expect(client.socket.readyState).toBe(WebSocket.OPEN);
    expect(authenticateRequest).toHaveBeenCalledOnce();
  });

  it.each([
    ["JSON として読めない", "{"],
    ["type がない", "{}"],
    ["知っている type で形が違う", JSON.stringify({ type: "auth", token: 1 })],
    ["閲覧中の ID がない", JSON.stringify({ type: "viewing", workspaceId: null })],
    ["文字ではない", Buffer.from(JSON.stringify({ type: "auth", token: "token" }))],
  ])("%sメッセージなら、切る", async (_, data) => {
    const client = await connect();

    client.socket.send(data);

    expect(await client.closed).toBe(1008);
  });

  it("大きすぎるメッセージなら、切る", async () => {
    const client = await connect();

    client.auth("a".repeat(16 * 1024));

    expect(await client.closed).toBe(1009);
  });
});

describe("閲覧中", () => {
  const TASK_ID = "0b0c6a0e-5f0c-4d6a-9d0a-3c1f2f6f3b11";

  const createWorkspace = async (memberIds: string[]) => {
    const [workspace] = await db
      .insert(workspaces)
      .values({ name: "開発チーム", idPrefix: "TSK" })
      .returning();
    await db
      .insert(workspaceMembers)
      .values(memberIds.map((userId) => ({ workspaceId: workspace.id, userId })));
    return workspace.id;
  };

  const view = (client: Client, workspaceId: string | null, taskId: string | null = null) =>
    client.socket.send(JSON.stringify({ type: "viewing", workspaceId, taskId }));

  const waitForViewers = (client: Client, viewers: { userId: string; taskId: string | null }[]) =>
    vi.waitFor(() => {
      const presence = client.messages.filter(
        (message) => (message as { type: string }).type === "presence",
      );
      expect(presence.at(-1)).toEqual({
        type: "presence",
        workspaceId: expect.any(String),
        viewers,
      });
    });

  it("メンバーどうしの画面を互いに知らせ、所属していない人には知らせない", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const me = await connectAs("user_me");
    const other = await connectAs("user_other");
    const outsider = await connectAs("user_outsider");

    view(outsider, workspaceId);
    view(me, workspaceId);
    await waitForViewers(me, [{ userId: "user_me", taskId: null }]);
    view(other, workspaceId, TASK_ID);

    const viewers = [
      { userId: "user_me", taskId: null },
      { userId: "user_other", taskId: TASK_ID },
    ];
    await waitForViewers(me, viewers);
    await waitForViewers(other, viewers);
    await flush(outsider);
    expect(outsider.messages).toEqual([{ type: "ready" }]);
  });

  it("ID の形でないチームを開いても切らず、前の画面を消す", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const me = await connectAs("user_me");
    const other = await connectAs("user_other");
    view(other, workspaceId, "not-a-uuid");
    await waitForViewers(other, [{ userId: "user_other", taskId: null }]);
    view(me, workspaceId);
    await waitForViewers(other, [
      { userId: "user_me", taskId: null },
      { userId: "user_other", taskId: null },
    ]);

    view(me, "not-a-uuid");

    await waitForViewers(other, [{ userId: "user_other", taskId: null }]);
    expect(me.socket.readyState).toBe(WebSocket.OPEN);
  });

  it("切れてから 5 秒たつと、残った人に知らせる", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const me = await connectAs("user_me");
    const other = await connectAs("user_other");
    view(me, workspaceId);
    await waitForViewers(me, [{ userId: "user_me", taskId: null }]);
    view(other, workspaceId);
    await waitForViewers(other, [
      { userId: "user_me", taskId: null },
      { userId: "user_other", taskId: null },
    ]);

    const setTimer = vi.spyOn(globalThis, "setTimeout");
    me.socket.close();
    await vi.waitFor(() => expect(setTimer).toHaveBeenCalledWith(expect.any(Function), 5 * SECOND));
    vi.advanceTimersByTime(5 * SECOND);

    await waitForViewers(other, [{ userId: "user_other", taskId: null }]);
  });

  it.each([
    ["除名された", (id: string) => [`/workspaces/${id}/members/user_me`, undefined] as const],
    ["チームを消された", (id: string) => [`/workspaces/${id}`, { name: "開発チーム" }] as const],
  ])("%s人の画面には、それ以降は知らせない", async (_, request) => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const me = await connectAs("user_me");
    view(me, workspaceId);
    await waitForViewers(me, [{ userId: "user_me", taskId: null }]);
    const [path, body] = request(workspaceId);

    const response = await requestAs(app, "user_other", path, { method: "DELETE", body });
    expect(response.status).toBe(204);
    await db
      .insert(workspaces)
      .values({ id: workspaceId, name: "x", idPrefix: "X" })
      .onConflictDoNothing();
    await db.insert(workspaceMembers).values({ workspaceId, userId: "user_new" });
    const newcomer = await connectAs("user_new");
    view(newcomer, workspaceId);

    await waitForViewers(newcomer, [{ userId: "user_new", taskId: null }]);
    await flush(me);
    expect(me.messages.at(-1)).toEqual({ type: "changed", workspaceId, target: "workspaces" });
  });
});

describe("ping", () => {
  it("30 秒ごとに、WebSocket の ping とメッセージの両方を送る", async () => {
    const client = await connectAs("user_me");
    const [socket] = webSocketServer.clients;

    for (let i = 0; i < 2; i++) {
      const pong = once(socket, "pong");
      vi.advanceTimersByTime(30 * SECOND);
      await pong;
    }
    await flush(client);

    expect(client.messages).toEqual([{ type: "ready" }, { type: "ping" }, { type: "ping" }]);
  });

  it("次の回までに応答がなければ、待たずに切る", async () => {
    const client = await connectAs("user_me", { autoPong: false });

    vi.advanceTimersByTime(30 * SECOND);
    await flush(client);
    expect(client.socket.readyState).toBe(WebSocket.OPEN);
    vi.advanceTimersByTime(30 * SECOND);

    expect(await client.closed).toBe(1006);
  });
});
