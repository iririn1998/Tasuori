import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerMessage } from "./messages.ts";
import { createPresence } from "./presence.ts";

const LEAVE_DELAY_MS = 5000;

const teamA = { workspaceId: "team-a", taskId: null };
const teamB = { workspaceId: "team-b", taskId: null };
const task = (id: string) => ({ workspaceId: "team-a", taskId: id });

const isMember = vi.fn<(workspaceId: string, userId: string) => Promise<boolean>>();

const setup = () => {
  const presence = createPresence({ isMember });
  // 画面を 1 つつなぎ、届いた一覧を「利用者:タスク」の形で集める
  const join = (userId: string) => {
    const received: string[] = [];
    const visit = presence.join(userId, {
      send: (data) => {
        const message = JSON.parse(data) as Extract<ServerMessage, { type: "presence" }>;
        const viewers = message.viewers.map((viewer) => `${viewer.userId}:${viewer.taskId}`);
        received.push(`${message.workspaceId} [${viewers.join(", ")}]`);
      },
    });
    return { ...visit, received };
  };
  return { presence, join };
};

// 所属の確認を、finish を呼ぶまで終わらせない
const holdCheck = () => {
  let finish: (result: boolean) => void = () => {};
  isMember.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  return (result: boolean) => finish(result);
};

beforeEach(() => {
  vi.useFakeTimers();
  isMember.mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
  isMember.mockReset();
});

describe("画面の移動", () => {
  it("同じチームを開いている全員に、いまいる人の一覧を送る", async () => {
    const { join } = setup();
    const [me, other, outsider] = [join("me"), join("other"), join("outsider")];

    await outsider.move(teamB);
    await me.move(teamA);
    await other.move(task("task-1"));

    expect(isMember).toHaveBeenCalledWith("team-a", "me");
    expect(me.received).toEqual(["team-a [me:null]", "team-a [me:null, other:task-1]"]);
    expect(other.received).toEqual(["team-a [me:null, other:task-1]"]);
    expect(outsider.received).toEqual(["team-b [outsider:null]"]);
  });

  it("同じチームの中で移ると、確かめ終わるまで前の画面を残し、1 回で置き換える", async () => {
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await other.move(teamA);
    await me.move(task("task-1"));
    other.received.length = 0;

    const finish = holdCheck();
    const moving = me.move(task("task-2"));
    expect(other.received).toEqual([]);
    finish(true);
    await moving;

    expect(other.received).toEqual(["team-a [me:task-2, other:null]"]);
  });

  it("別のチームへ移ると、前のチームからはすぐに消す", async () => {
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await me.move(teamA);
    await other.move(teamA);
    other.received.length = 0;

    await me.move(teamB);

    expect(other.received).toEqual(["team-a [other:null]"]);
    expect(me.received.at(-1)).toBe("team-b [me:null]");
  });

  it("チームの画面でなければ、所属を確かめずにすぐ消す", async () => {
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await me.move(teamA);
    await other.move(teamA);
    isMember.mockClear();

    void me.move(undefined);

    expect(other.received.at(-1)).toBe("team-a [other:null]");
    expect(isMember).not.toHaveBeenCalled();
  });

  it("所属していないチームへ移ると、前の画面を消し、そのチームの一覧には出さない", async () => {
    const { join } = setup();
    const [me, other, stranger] = [join("me"), join("other"), join("stranger")];
    await me.move(teamA);
    await other.move(teamA);
    await stranger.move(teamB);
    me.received.length = 0;

    isMember.mockResolvedValueOnce(false);
    await me.move(teamB);

    expect(other.received.at(-1)).toBe("team-a [other:null]");
    expect(stranger.received).toEqual(["team-b [stranger:null]"]);
    expect(me.received).toEqual([]);
  });

  it("所属を確かめられなければ、ログに残して前の画面を消す", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await me.move(teamA);
    await other.move(teamA);

    isMember.mockRejectedValueOnce(new Error("database"));
    await me.move(task("task-1"));

    expect(other.received.at(-1)).toBe("team-a [other:null]");
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });

  it("確かめている間に次の画面へ移ったら、前の結果は捨てる", async () => {
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await other.move(teamA);
    other.received.length = 0;

    const finish = holdCheck();
    const moving = me.move(task("task-1"));
    await me.move(task("task-2"));
    finish(true);
    await moving;

    expect(other.received).toEqual(["team-a [me:task-2, other:null]"]);
  });
});

describe("切断", () => {
  it("5 秒待ってから、抜けたことを知らせる", async () => {
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await me.move(teamA);
    await other.move(teamA);
    me.received.length = 0;
    other.received.length = 0;

    me.leave();
    vi.advanceTimersByTime(LEAVE_DELAY_MS - 1);
    expect(other.received).toEqual([]);
    vi.advanceTimersByTime(1);

    expect(other.received).toEqual(["team-a [other:null]"]);
    expect(me.received).toEqual([]);
  });

  it("チームの画面を開いていなければ、待つものを残さない", () => {
    const { join } = setup();

    join("me").leave();

    expect(vi.getTimerCount()).toBe(0);
  });

  it("確かめている間に切れたら、結果は捨てる", async () => {
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await other.move(teamA);
    other.received.length = 0;

    const finish = holdCheck();
    const moving = me.move(teamA);
    me.leave();
    finish(true);
    await moving;
    vi.runAllTimers();

    expect(other.received).toEqual([]);
  });

  it("5 秒以内に同じ人がつなぎ直したら、切れた分を待たずに置き換える", async () => {
    const { join } = setup();
    const [me, other, reader] = [join("me"), join("other"), join("reader")];
    await me.move(task("task-1"));
    await other.move(teamA);
    await reader.move(teamA);
    me.leave();
    reader.leave();
    other.received.length = 0;

    await join("me").move(task("task-2"));
    expect(other.received).toEqual(["team-a [other:null, reader:null, me:task-2]"]);
    vi.runAllTimers();

    expect(other.received).toEqual([
      "team-a [other:null, reader:null, me:task-2]",
      "team-a [other:null, me:task-2]",
    ]);
  });

  it.each([
    ["別のチーム", teamB],
    ["チームの外の画面", undefined],
  ])("つなぎ直した先が%sなら、前のチームからすぐに消す", async (_, next) => {
    const { join } = setup();
    const [me, other] = [join("me"), join("other")];
    await me.move(teamA);
    await other.move(teamA);
    me.leave();

    await join("me").move(next);

    expect(other.received.at(-1)).toBe("team-a [other:null]");
  });

  it("前からつながっている画面の移動では、切れた分を消さない", async () => {
    const { join } = setup();
    const [first, second, other] = [join("me"), join("me"), join("other")];
    await first.move(task("task-1"));
    await second.move(task("task-2"));
    await other.move(teamA);
    first.leave();

    await second.move(task("task-3"));

    expect(other.received.at(-1)).toBe("team-a [me:task-1, me:task-3, other:null]");
  });
});

describe("removeMembers", () => {
  it("外れた人の画面を、切断を待っている分も含めてすぐに消し、以降は送らない", async () => {
    const { presence, join } = setup();
    const [removed, left, other] = [join("removed"), join("removed"), join("other")];
    await removed.move(teamA);
    await left.move(task("task-1"));
    await other.move(teamA);
    left.leave();
    removed.received.length = 0;
    other.received.length = 0;

    presence.removeMembers("team-a", ["removed"]);
    vi.runAllTimers();
    await other.move(task("task-1"));

    expect(other.received).toEqual(["team-a [other:null]", "team-a [other:task-1]"]);
    expect(removed.received).toEqual([]);
  });

  it("ほかのチームを開いている画面は残す", async () => {
    const { presence, join } = setup();
    const [me, other] = [join("me"), join("other")];
    await me.move(teamB);
    await other.move(teamB);
    other.received.length = 0;

    presence.removeMembers("team-a", ["me"]);

    expect(other.received).toEqual([]);
  });

  it("所属を確かめている間に外れたら、結果を捨てて前の画面も消す", async () => {
    const { presence, join } = setup();
    const [me, inA, inB] = [join("me"), join("other"), join("other")];
    await me.move(teamA);
    await inA.move(teamA);
    await inB.move(teamB);
    inB.received.length = 0;

    const finish = holdCheck();
    const moving = me.move(teamB);
    presence.removeMembers("team-b", ["me"]);
    finish(true);
    await moving;

    expect(inA.received.at(-1)).toBe("team-a [other:null]");
    expect(inB.received).toEqual([]);
  });

  it("前に開いていたチームから外れても、移る途中の別のチームは確かめて出す", async () => {
    const { presence, join } = setup();
    const [me, other] = [join("me"), join("other")];
    await me.move(teamA);
    await other.move(teamB);

    const finish = holdCheck();
    const moving = me.move(teamB);
    presence.removeMembers("team-a", ["me"]);
    finish(true);
    await moving;

    expect(other.received.at(-1)).toBe("team-b [me:null, other:null]");
  });
});
