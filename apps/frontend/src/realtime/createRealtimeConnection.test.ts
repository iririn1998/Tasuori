import { FakeWebSocket } from "@/test/FakeWebSocket.ts";
import { createRealtimeConnection } from "./createRealtimeConnection.ts";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const getToken = vi.fn<() => Promise<string | null>>();
const onReady = vi.fn();
const onChange = vi.fn();
const onPresence = vi.fn();
const onDisconnect = vi.fn();
const sockets = FakeWebSocket.instances;

let connection: ReturnType<typeof createRealtimeConnection>;

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const start = async () => {
  connection = createRealtimeConnection({
    getToken,
    onReady,
    onChange,
    onPresence,
    onDisconnect,
  });
  await wait(0);
};

const latest = () => sockets[sockets.length - 1];

const receive = (message: unknown) => latest().receive(JSON.stringify(message));

const becomeReady = () => {
  latest().open();
  receive({ type: "ready" });
};

const setVisibility = async (state: DocumentVisibilityState) => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  document.dispatchEvent(new Event("visibilitychange"));
  await wait(0);
};

// 切れてから、ちょうど ms 後につなぎ直すことを確かめる
const expectReconnectAfter = async (ms: number) => {
  const { length } = sockets;
  await wait(ms - 1);
  expect(sockets).toHaveLength(length);
  await wait(1);
  expect(sockets).toHaveLength(length + 1);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeWebSocket);
  // 間隔のばらつきをなくし、最も長くする
  vi.spyOn(Math, "random").mockReturnValue(1);
  getToken.mockResolvedValue("token-1");
});

afterEach(() => {
  connection.dispose();
  sockets.length = 0;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("接続", () => {
  it("トークンを取ってからつなぎ、つながったら最初にトークンを送る", async () => {
    await start();

    expect(sockets.map(({ url }) => url)).toEqual([
      `${location.origin.replace("http", "ws")}/api/realtime`,
    ]);
    expect(latest().sent).toEqual([]);
    latest().open();
    expect(latest().sent).toEqual([{ type: "auth", token: "token-1" }]);
  });

  it("ready・変更・閲覧中の人の通知を伝え、ping と知らないメッセージは無視して、つながったままにする", async () => {
    await start();
    const changed = { type: "changed", workspaceId: "workspace-1", target: "tasks" };
    const presence = { type: "presence", workspaceId: "workspace-1", viewers: [] };

    becomeReady();
    receive({ type: "ping" });
    receive({ type: "unknown" });
    receive(presence);
    receive({ ...changed, target: "comments" });
    receive(changed);

    expect(onReady).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(changed);
    expect(onPresence).toHaveBeenCalledExactlyOnceWith(presence);
    expect(latest().isClosedByClient).toBe(false);
  });

  it("メッセージは、ログインを確かめ終わってから切れるまでの間だけ送る", async () => {
    const viewing = (taskId: string) =>
      ({ type: "viewing", workspaceId: "workspace-1", taskId }) as const;
    await start();
    const [socket] = sockets;
    connection.send(viewing("before-open"));
    socket.open();
    connection.send(viewing("before-ready"));

    receive({ type: "ready" });
    connection.send(viewing("ready"));
    socket.drop();
    connection.send(viewing("dropped"));
    await wait(SECOND);
    latest().open();
    connection.send(viewing("reconnecting"));

    const auth = { type: "auth", token: "token-1" };
    expect(sockets.map(({ sent }) => sent)).toEqual([[auth, viewing("ready")], [auth]]);
  });

  it("切れたときと、タブが隠れたときに知らせる", async () => {
    await start();
    becomeReady();
    onDisconnect.mockClear();

    latest().drop();
    expect(onDisconnect).toHaveBeenCalledOnce();
    await wait(SECOND);
    becomeReady();
    onDisconnect.mockClear();
    await setVisibility("hidden");

    expect(onDisconnect).toHaveBeenCalledOnce();
  });
});

describe("トークンの送り直し", () => {
  it("5 分ごとに新しいトークンを送る", async () => {
    await start();
    becomeReady();
    getToken.mockResolvedValueOnce("token-2").mockResolvedValueOnce("token-3");

    for (let elapsed = 0; elapsed < 10 * MINUTE; elapsed += 30 * SECOND) {
      await wait(30 * SECOND);
      receive({ type: "ping" });
    }

    expect(latest().sent).toEqual(
      ["token-1", "token-2", "token-3"].map((token) => ({ type: "auth", token })),
    );
    expect(sockets).toHaveLength(1);
  });

  it("トークンを取れなければ送らず、取っている間に切れても送らない", async () => {
    await start();
    becomeReady();
    getToken.mockRejectedValueOnce(new Error("offline")).mockImplementationOnce(async () => {
      latest().drop();
      return "token-2";
    });

    for (let elapsed = 0; elapsed < 10 * MINUTE; elapsed += 30 * SECOND) {
      await wait(30 * SECOND);
      receive({ type: "ping" });
    }

    expect(sockets[0].sent).toEqual([{ type: "auth", token: "token-1" }]);
  });
});

describe("つなぎ直し", () => {
  it("つながらなければ、1 秒から倍に延ばし、最長 30 秒でつなぎ直す", async () => {
    await start();

    for (const seconds of [1, 2, 4, 8, 16, 30, 30]) {
      latest().drop();
      await expectReconnectAfter(seconds * SECOND);
    }
  });

  it("間隔を、2 割までばらつかせる", async () => {
    vi.mocked(Math.random).mockReturnValue(0);
    await start();

    latest().drop();

    await expectReconnectAfter(800);
  });

  it.each([
    ["ログアウト済みで null に", () => Promise.resolve(null)],
    ["オフラインで例外に", () => Promise.reject(new Error("offline"))],
  ])("トークンが%sなれば、つながずにやり直す", async (_, result) => {
    getToken.mockImplementationOnce(result).mockImplementationOnce(result);
    await start();

    expect(sockets).toHaveLength(0);
    await wait(SECOND);
    expect(sockets).toHaveLength(0);
    await expectReconnectAfter(2 * SECOND);
  });

  it("ready の前に切られても（4401 など）、新しいトークンで、間隔を延ばしながらつなぎ直す", async () => {
    await start();
    latest().open();
    latest().drop();
    getToken.mockResolvedValue("token-2");

    await expectReconnectAfter(SECOND);
    latest().open();
    expect(latest().sent).toEqual([{ type: "auth", token: "token-2" }]);
    latest().drop();
    await expectReconnectAfter(2 * SECOND);
  });

  it("ready の直後に切られ続けたら、間隔を戻さない", async () => {
    await start();

    for (const seconds of [1, 2, 4]) {
      becomeReady();
      await wait(29 * SECOND);
      latest().drop();
      await expectReconnectAfter(seconds * SECOND);
    }
  });

  it("ready から 30 秒続いたら、間隔を 1 秒に戻す", async () => {
    await start();
    latest().drop();
    await expectReconnectAfter(SECOND);

    becomeReady();
    await wait(30 * SECOND);
    latest().drop();

    await expectReconnectAfter(SECOND);
  });

  it("70 秒間何も届かなければ、切れたとみなしてつなぎ直す", async () => {
    await start();
    becomeReady();
    await wait(60 * SECOND);
    receive({ type: "ping" });
    await wait(70 * SECOND - 1);
    expect(latest().isClosedByClient).toBe(false);

    await wait(1);

    expect(latest().isClosedByClient).toBe(true);
    await expectReconnectAfter(SECOND);
  });

  it("トークンの取得が終わらないときも、70 秒でやり直す", async () => {
    getToken.mockReturnValueOnce(new Promise(() => {}));
    await start();
    await wait(70 * SECOND);

    await expectReconnectAfter(SECOND);
  });
});

describe("タブと通信の状態", () => {
  it("タブが隠れたら切ってつなぎ直さず、戻ったらすぐにつなぐ", async () => {
    await start();
    becomeReady();

    await setVisibility("hidden");
    expect(latest().isClosedByClient).toBe(true);
    latest().drop();
    await wait(MINUTE);
    expect(sockets).toHaveLength(1);

    await setVisibility("visible");
    expect(sockets).toHaveLength(2);
  });

  it("隠れたタブで始めたら、見えるまでつながない", async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await start();
    window.dispatchEvent(new Event("online"));
    await wait(MINUTE);
    expect(sockets).toHaveLength(0);

    await setVisibility("visible");
    expect(sockets).toHaveLength(1);
  });

  it("トークンを取っている間にタブが隠れたら、つながない", async () => {
    getToken.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve("token-1"), SECOND);
        }),
    );
    await start();

    await setVisibility("hidden");
    await wait(MINUTE);

    expect(sockets).toHaveLength(0);
  });

  it("通信が戻ったら、つながっているように見えても捨てて、すぐにつなぎ直す", async () => {
    await start();
    becomeReady();

    window.dispatchEvent(new Event("online"));
    await wait(0);

    expect(sockets).toHaveLength(2);
    expect(sockets[0].isClosedByClient).toBe(true);
    sockets[0].receive(JSON.stringify({ type: "ready" }));
    sockets[0].drop();
    await wait(MINUTE);
    expect(sockets).toHaveLength(2);
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("つなぎ直しを待っている間にタブに戻っても、二重につながない", async () => {
    await start();
    latest().drop();
    await setVisibility("visible");
    expect(sockets).toHaveLength(2);

    await wait(10 * SECOND);
    expect(sockets).toHaveLength(2);
  });
});

describe("dispose", () => {
  it.each([
    ["つないでいる途中", () => {}],
    ["つながっているとき", () => becomeReady()],
    [
      "ready が 2 回届いたとき",
      () => {
        becomeReady();
        receive({ type: "ready" });
      },
    ],
    ["つなぎ直しを待っているとき", () => latest().drop()],
  ])("%sに止めたら、その後は何が起きてもつながない", async (_, prepare) => {
    await start();
    prepare();
    onReady.mockClear();

    connection.dispose();
    expect(latest().isClosedByClient).toBe(true);
    const sent = [...latest().sent];
    latest().open();
    receive({ type: "ready" });
    window.dispatchEvent(new Event("online"));
    await setVisibility("visible");
    expect(vi.getTimerCount()).toBe(0);
    await wait(20 * MINUTE);

    expect(sockets).toHaveLength(1);
    expect(latest().sent).toEqual(sent);
    expect(getToken).toHaveBeenCalledOnce();
    expect(onReady).not.toHaveBeenCalled();
  });
});
