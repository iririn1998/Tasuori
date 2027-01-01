import { act } from "react";
import { useAuth } from "@clerk/react";
import { disposeRealtimeConnections } from "@/realtime/realtimeConnections.ts";
import { clearOutboxes, countOutboxes } from "@/sync/outbox.ts";
import { disposeTaskSyncRegistries } from "@/sync/taskSyncRegistries.ts";
import { renderHook } from "@/test/renderHook.ts";
import { pickStartWorkspace, rememberLastWorkspace } from "@/utils/lastWorkspace.ts";
import { useLogout } from "./useLogout.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useAuth: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("@/sync/outbox.ts", () => ({ countOutboxes: vi.fn(), clearOutboxes: vi.fn() }));
vi.mock("@/realtime/realtimeConnections.ts", () => ({ disposeRealtimeConnections: vi.fn() }));
vi.mock("@/sync/taskSyncRegistries.ts", () => ({ disposeTaskSyncRegistries: vi.fn() }));

const mockSignOut = (signOut: () => Promise<void>) => {
  const mock = vi.fn(signOut);
  vi.mocked(useAuth).mockReturnValue({
    userId: "user_1",
    signOut: mock,
  } as unknown as ReturnType<typeof useAuth>);
  return mock;
};

const workspaces = [
  { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" },
  { id: "workspace-2", name: "企画チーム", idPrefix: "PLN" },
];

beforeEach(() => {
  showSnackbar.mockClear();
  vi.mocked(countOutboxes).mockReset().mockResolvedValue(0);
  vi.mocked(clearOutboxes).mockReset().mockResolvedValue();
  vi.mocked(disposeTaskSyncRegistries).mockClear();
  vi.mocked(disposeRealtimeConnections).mockClear();
  rememberLastWorkspace("user_1", "workspace-2");
});

afterEach(() => {
  localStorage.clear();
});

describe("useLogout", () => {
  it("未送信の変更がなければすぐにログアウトし、ログイン画面へ移動して、記録と端末のデータを消す", async () => {
    const signOut = mockSignOut(async () => {});
    const result = renderHook(() => useLogout());
    await act(() => result.current.requestLogout());

    expect(countOutboxes).toHaveBeenCalledExactlyOnceWith("user_1");
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ redirectUrl: "/login" });
    expect(pickStartWorkspace("user_1", workspaces)).toEqual(workspaces[0]);
    expect(disposeRealtimeConnections).toHaveBeenCalledOnce();
    expect(disposeTaskSyncRegistries).toHaveBeenCalledOnce();
    expect(clearOutboxes).toHaveBeenCalledExactlyOnceWith("user_1");
    expect(vi.mocked(disposeTaskSyncRegistries).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(clearOutboxes).mock.invocationCallOrder[0],
    );
    expect(result.current.isSigningOut).toBe(false);
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("未送信の変更があれば、件数を返してログアウトせず、確定したらログアウトする", async () => {
    vi.mocked(countOutboxes).mockResolvedValue(3);
    const signOut = mockSignOut(async () => {});
    const result = renderHook(() => useLogout());
    await act(() => result.current.requestLogout());

    expect(result.current.unsentCount).toBe(3);
    expect(signOut).not.toHaveBeenCalled();

    await act(() => result.current.logout());
    expect(result.current.unsentCount).toBe(0);
    expect(signOut).toHaveBeenCalledOnce();
    expect(clearOutboxes).toHaveBeenCalledExactlyOnceWith("user_1");
  });

  it("確かめている間に取りやめたら、ログアウトしない", async () => {
    vi.mocked(countOutboxes).mockResolvedValue(1);
    const signOut = mockSignOut(async () => {});
    const result = renderHook(() => useLogout());
    await act(() => result.current.requestLogout());
    act(() => result.current.cancelLogout());

    expect(result.current.unsentCount).toBe(0);
    expect(signOut).not.toHaveBeenCalled();
  });

  it("ログアウトできなければ、エラーを伝えて再びログアウトできるようにし、記録と端末のデータは残す", async () => {
    mockSignOut(async () => {
      throw new Error("network");
    });
    const result = renderHook(() => useLogout());
    await act(() => result.current.requestLogout());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "ログアウトできませんでした。時間をおいて再度お試しください。",
    });
    expect(pickStartWorkspace("user_1", workspaces)).toEqual(workspaces[1]);
    expect(disposeRealtimeConnections).not.toHaveBeenCalled();
    expect(disposeTaskSyncRegistries).not.toHaveBeenCalled();
    expect(clearOutboxes).not.toHaveBeenCalled();
    expect(result.current.isSigningOut).toBe(false);
  });
});
