import { act } from "react";
import { useAuth } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useLogout } from "./useLogout.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useAuth: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const mockSignOut = (signOut: () => Promise<void>) => {
  const mock = vi.fn(signOut);
  vi.mocked(useAuth).mockReturnValue({ signOut: mock } as unknown as ReturnType<typeof useAuth>);
  return mock;
};

beforeEach(() => {
  showSnackbar.mockClear();
});

describe("useLogout", () => {
  it("ログアウトして、ログイン画面へ移動する", async () => {
    const signOut = mockSignOut(async () => {});
    const result = renderHook(() => useLogout());
    await act(() => result.current.logout());

    expect(signOut).toHaveBeenCalledExactlyOnceWith({ redirectUrl: "/login" });
    expect(result.current.isSigningOut).toBe(false);
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("ログアウトできなければ、エラーを伝えて再びログアウトできるようにする", async () => {
    mockSignOut(async () => {
      throw new Error("network");
    });
    const result = renderHook(() => useLogout());
    await act(() => result.current.logout());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "ログアウトできませんでした。時間をおいて再度お試しください。",
    });
    expect(result.current.isSigningOut).toBe(false);
  });
});
