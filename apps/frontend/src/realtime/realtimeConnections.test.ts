import { getToken } from "@clerk/react";
import { createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { membersQuery } from "@/api/membersQuery.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { queryClient } from "@/queryClient.ts";
import { createRealtimeConnection } from "./createRealtimeConnection.ts";
import { presenceStore } from "./presenceStore.ts";
import { disposeRealtimeConnections, startRealtimeConnection } from "./realtimeConnections.ts";

vi.mock("@clerk/react", () => ({ getToken: vi.fn() }));
vi.mock("./createRealtimeConnection.ts", () => ({ createRealtimeConnection: vi.fn() }));

const send = vi.fn();
const dispose = vi.fn();
const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });
const membersKey = membersQuery("workspace-1").queryKey;

const isInvalidated = (queryKey: readonly unknown[]) =>
  queryClient.getQueryState(queryKey)?.isInvalidated;

beforeEach(() => {
  vi.mocked(createRealtimeConnection).mockReturnValue({ send, dispose });
  queryClient.setQueryData(workspacesQuery.queryKey, []);
  queryClient.setQueryData(membersKey, {
    members: [],
    invitations: [],
    seats: { used: 0, limit: 10 },
  });
});

afterEach(() => {
  disposeRealtimeConnections();
  queryClient.clear();
  vi.resetAllMocks();
});

describe("startRealtimeConnection", () => {
  it("同じ利用者の接続は 1 つだけ作り、Clerk のトークンを使う", () => {
    startRealtimeConnection("user_1", router);
    startRealtimeConnection("user_1", router);

    expect(createRealtimeConnection).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ getToken }),
    );
  });

  it("通知では変わったものだけを、つながったときはすべてを取り直す", async () => {
    startRealtimeConnection("user_1", router);
    const [{ onReady, onChange }] = vi.mocked(createRealtimeConnection).mock.calls[0];

    onChange({ type: "changed", workspaceId: "workspace-1", target: "members" });
    await vi.waitFor(() => expect(isInvalidated(membersKey)).toBe(true));
    expect(isInvalidated(workspacesQuery.queryKey)).toBe(false);

    onReady();
    await vi.waitFor(() => expect(isInvalidated(workspacesQuery.queryKey)).toBe(true));
  });

  it("つながったら開いている画面を伝え、閲覧中の人の一覧は、切れるまで持つ", () => {
    startRealtimeConnection("user_1", router);
    const [{ onReady, onPresence, onDisconnect }] =
      vi.mocked(createRealtimeConnection).mock.calls[0];
    expect(send).not.toHaveBeenCalled();

    onReady();
    expect(send).toHaveBeenCalledExactlyOnceWith({
      type: "viewing",
      workspaceId: null,
      taskId: null,
    });

    const presence = { type: "presence", workspaceId: "workspace-1", viewers: [] } as const;
    onPresence({ ...presence, viewers: [] });
    expect(presenceStore.getSnapshot()).toEqual(presence);
    onDisconnect();
    expect(presenceStore.getSnapshot()).toBeNull();
  });
});

describe("disposeRealtimeConnections", () => {
  it("接続・取り直し・画面を伝えることを止め、次に始めるときは作り直す", async () => {
    const unsubscribe = vi.fn();
    vi.spyOn(router, "subscribe").mockReturnValueOnce(unsubscribe);
    startRealtimeConnection("user_1", router);
    const [{ onReady }] = vi.mocked(createRealtimeConnection).mock.calls[0];

    disposeRealtimeConnections();
    onReady();
    await new Promise((resolve) => setTimeout(resolve));

    expect(dispose).toHaveBeenCalledOnce();
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(isInvalidated(workspacesQuery.queryKey)).toBe(false);
    startRealtimeConnection("user_1", router);
    expect(createRealtimeConnection).toHaveBeenCalledTimes(2);
  });
});
