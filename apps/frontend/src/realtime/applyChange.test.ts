import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { fetchInvitations } from "@/api/invitations.ts";
import { invitationsQuery } from "@/api/invitationsQuery.ts";
import { fetchMembers } from "@/api/members.ts";
import { membersQuery } from "@/api/membersQuery.ts";
import { fetchWorkspaces } from "@/api/workspaces.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import type { ChangedMessage } from "@/schema/realtimeMessageSchema.ts";
import { createChangeApplier } from "./applyChange.ts";

vi.mock("@/api/workspaces.ts", () => ({ fetchWorkspaces: vi.fn() }));
vi.mock("@/api/members.ts", () => ({ fetchMembers: vi.fn() }));
vi.mock("@/api/invitations.ts", () => ({ fetchInvitations: vi.fn() }));

const FETCH_MS = 400;

const teamOf = (id: string, name = id) => ({ id, name, idPrefix: "TSK" });
const membersOf = (used: number) => ({ members: [], invitations: [], seats: { used, limit: 10 } });
const change = (target: ChangedMessage["target"], workspaceId = "a"): ChangedMessage => ({
  type: "changed",
  workspaceId,
  target,
});

let queryClient: QueryClient;
let applier: ReturnType<typeof createChangeApplier>;
// サーバーに保存されている値。取得は、届いた時点の値を、時間を置いて返す
let server: { teams: ReturnType<typeof teamOf>[]; seats: number };

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const respond = <T>(value: T) =>
  new Promise<T>((resolve) => {
    setTimeout(() => resolve(value), FETCH_MS);
  });

const getSeats = () => queryClient.getQueryData(membersQuery("a").queryKey)?.seats.used;

// 所属チーム・招待・チーム a のメンバーを表示し、通知を受け取り始める
const open = async () => {
  new QueryObserver(queryClient, workspacesQuery).subscribe(() => {});
  new QueryObserver(queryClient, invitationsQuery).subscribe(() => {});
  new QueryObserver(queryClient, membersQuery("a")).subscribe(() => {});
  await wait(FETCH_MS);
  applier = createChangeApplier(queryClient);
  vi.clearAllMocks();
};

beforeEach(() => {
  vi.useFakeTimers();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  server = { teams: [teamOf("a")], seats: 1 };
  vi.mocked(fetchWorkspaces).mockImplementation(() => respond(server.teams));
  vi.mocked(fetchMembers).mockImplementation(() => respond(membersOf(server.seats)));
  vi.mocked(fetchInvitations).mockImplementation(() => respond([]));
});

afterEach(() => {
  applier.dispose();
  queryClient.clear();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("applyChange", () => {
  it("変わったものだけを、すぐに取り直す", async () => {
    await open();

    server.seats = 2;
    applier.applyChange(change("members"));
    await wait(FETCH_MS);
    expect(getSeats()).toBe(2);
    expect(fetchMembers).toHaveBeenCalledExactlyOnceWith("a");
    expect(fetchWorkspaces).not.toHaveBeenCalled();

    server.teams = [teamOf("a", "新しい名前")];
    applier.applyChange(change("workspaces"));
    await wait(FETCH_MS);
    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual(server.teams);
    expect(fetchMembers).toHaveBeenCalledOnce();
    expect(fetchInvitations).not.toHaveBeenCalled();
  });

  it("開いたことのないチームの通知では、何も取らない", async () => {
    await open();

    applier.applyChange(change("members", "b"));
    applier.applyChange(change("tasks", "b"));
    await wait(FETCH_MS);

    expect(fetchMembers).not.toHaveBeenCalled();
  });

  it("続けて届いた通知は、最初の 1 回と、300 ミリ秒ごとの 1 回にまとめる", async () => {
    vi.mocked(fetchMembers).mockImplementation(async () => membersOf(server.seats));
    await open();

    for (let i = 0; i < 6; i++) {
      server.seats += 1;
      applier.applyChange(change("members"));
      await wait(100);
    }
    await wait(300);

    expect(fetchMembers).toHaveBeenCalledTimes(3);
    expect(getSeats()).toBe(7);
  });

  it("取得が間隔より遅いまま通知が続いても、取り消さずに画面を更新し続け、最後の値になる", async () => {
    await open();
    const seen = new Set<number | undefined>();

    for (let i = 0; i < 20; i++) {
      server.seats += 1;
      applier.applyChange(change("members"));
      await wait(200);
      seen.add(getSeats());
    }
    expect(seen.size).toBeGreaterThan(5);

    await wait(2 * FETCH_MS + 300);
    expect(getSeats()).toBe(server.seats);
  });

  it("取得が終わるのを待つ間に届いた分は、1 回の取り直しにまとめる", async () => {
    await open();
    vi.mocked(fetchMembers).mockImplementationOnce(async () => {
      await respond(null);
      await respond(null);
      return membersOf(1);
    });

    for (let i = 0; i < 6; i++) {
      server.seats += 1;
      applier.applyChange(change("members"));
      await wait(100);
    }
    await wait(3 * FETCH_MS);

    expect(fetchMembers).toHaveBeenCalledTimes(2);
    expect(getSeats()).toBe(server.seats);
  });

  // 画面がまだ描かれておらず、取得だけが始まっているとき
  it("最初の取得の途中で届いたら、終わった後に開いた画面で取り直す", async () => {
    applier = createChangeApplier(queryClient);
    void queryClient.fetchQuery(membersQuery("a"));
    await wait(FETCH_MS / 2);

    server.seats = 2;
    applier.applyChange(change("members"));
    await wait(FETCH_MS / 2);
    expect(getSeats()).toBe(1);
    new QueryObserver(queryClient, { ...membersQuery("a"), staleTime: 1000 }).subscribe(() => {});
    await wait(FETCH_MS);

    expect(getSeats()).toBe(2);
  });

  it("待っている取得が失敗しても、取り直す", async () => {
    await open();
    vi.mocked(fetchMembers).mockImplementationOnce(async () => {
      await respond(null);
      throw new Error("network");
    });
    void queryClient.refetchQueries({ queryKey: membersQuery("a").queryKey });
    await wait(FETCH_MS / 2);

    server.seats = 2;
    applier.applyChange(change("members"));
    await wait(2 * FETCH_MS);

    expect(getSeats()).toBe(2);
  });
});

describe("applyReady", () => {
  it("手元にあるチームの情報をすべて取り直し、招待は取り直さない", async () => {
    await open();

    server = { teams: [teamOf("a", "新しい名前")], seats: 2 };
    applier.applyReady();
    await wait(FETCH_MS);

    expect(getSeats()).toBe(2);
    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual(server.teams);
    expect(fetchInvitations).not.toHaveBeenCalled();
  });
});

describe("届いた招待", () => {
  it("招待が届いたら、招待だけを取り直す", async () => {
    await open();

    applier.applyChange(change("invitations", "b"));
    await wait(FETCH_MS);

    expect(fetchInvitations).toHaveBeenCalledOnce();
    expect(fetchWorkspaces).not.toHaveBeenCalled();
    expect(fetchMembers).not.toHaveBeenCalled();
  });

  it("一覧に新しいチームがあれば、招待も 1 回だけ取り直す", async () => {
    await open();

    server.teams = [teamOf("a"), teamOf("b")];
    applier.applyChange(change("workspaces"));
    await wait(FETCH_MS);
    expect(fetchInvitations).toHaveBeenCalledOnce();

    await wait(FETCH_MS);
    applier.applyChange(change("workspaces"));
    await wait(2 * FETCH_MS);
    expect(fetchInvitations).toHaveBeenCalledOnce();
  });

  it("つながる前に一覧の取り直しが終わっていても、件数が変わらなくても、新しいチームに気づく", async () => {
    await open();
    server.teams = [teamOf("b")];
    void queryClient.refetchQueries({ queryKey: workspacesQuery.queryKey, exact: true });
    await wait(FETCH_MS);
    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual(server.teams);

    applier.applyReady();
    await wait(FETCH_MS);

    expect(fetchInvitations).toHaveBeenCalledOnce();
  });

  it("チームが減っただけなら、取り直さない", async () => {
    server.teams = [teamOf("a"), teamOf("b")];
    await open();

    server.teams = [teamOf("a")];
    applier.applyChange(change("workspaces"));
    await wait(2 * FETCH_MS);

    expect(fetchInvitations).not.toHaveBeenCalled();
  });
});

describe("dispose", () => {
  it("まとめている取り直しも、取得が終わるのを待っている取り直しも止める", async () => {
    await open();
    applier.applyChange(change("workspaces"));
    applier.applyChange(change("members"));
    await wait(100);
    // members は間隔が空くのを、workspaces は取得が終わるのを待つ
    applier.applyChange(change("members"));
    applier.applyChange(change("workspaces"));
    await wait(250);
    applier.dispose();
    vi.mocked(fetchMembers).mockClear();
    vi.mocked(fetchWorkspaces).mockClear();
    await wait(5 * FETCH_MS);

    expect(fetchMembers).not.toHaveBeenCalled();
    expect(fetchWorkspaces).not.toHaveBeenCalled();
  });

  it("まとめるためのタイマーを残さず、後から通知が届いても作らない", async () => {
    await open();
    const { applyChange, dispose } = applier;
    const count = vi.getTimerCount();
    applyChange(change("members", "b"));
    applyChange(change("members", "b"));
    expect(vi.getTimerCount()).toBeGreaterThan(count);

    dispose();
    expect(vi.getTimerCount()).toBe(count);

    applyChange(change("members", "b"));
    expect(vi.getTimerCount()).toBe(count);
  });
});
