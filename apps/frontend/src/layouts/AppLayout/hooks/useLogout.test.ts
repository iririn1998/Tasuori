import { act } from "react";
import { useAuth } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { pickStartWorkspace, rememberLastWorkspace } from "@/utils/lastWorkspace.ts";
import { useLogout } from "./useLogout.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useAuth: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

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
  rememberLastWorkspace("user_1", "workspace-2");
});

afterEach(() => {
  localStorage.clear();
});

describe("useLogout", () => {
  it("ログアウトして、ログイン画面へ移動し、最後に開いたチームの記録を消す", async () => {
    const signOut = mockSignOut(async () => {});
    const result = renderHook(() => useLogout());
    await act(() => result.current.logout());

    expect(signOut).toHaveBeenCalledExactlyOnceWith({ redirectUrl: "/login" });
    expect(pickStartWorkspace("user_1", workspaces)).toEqual(workspaces[0]);
    expect(result.current.isSigningOut).toBe(false);
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("ログアウトできなければ、エラーを伝えて再びログアウトできるようにし、記録は残す", async () => {
    mockSignOut(async () => {
      throw new Error("network");
    });
    const result = renderHook(() => useLogout());
    await act(() => result.current.logout());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "ログアウトできませんでした。時間をおいて再度お試しください。",
    });
    expect(pickStartWorkspace("user_1", workspaces)).toEqual(workspaces[1]);
    expect(result.current.isSigningOut).toBe(false);
  });
});
