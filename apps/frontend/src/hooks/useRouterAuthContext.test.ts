import { act, createElement, useEffect } from "react";
import type { MockInstance } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import type { useAuth, useUser } from "@clerk/react";
import { queryClient } from "@/queryClient.ts";
import { disposeRealtimeConnections } from "@/realtime/realtimeConnections.ts";
import { router } from "@/router.ts";
import { disposeTaskSyncRegistries } from "@/sync/taskSyncRegistries.ts";
import { useRouterAuthContext } from "./useRouterAuthContext.ts";

type AuthState = ReturnType<typeof useAuth>;
type UserState = ReturnType<typeof useUser>;

let mockState: { auth: AuthState; user: UserState };

vi.mock("@clerk/react", () => ({
  useAuth: () => mockState.auth,
  useUser: () => mockState.user,
}));
vi.mock("@/realtime/realtimeConnections.ts", () => ({ disposeRealtimeConnections: vi.fn() }));
vi.mock("@/sync/taskSyncRegistries.ts", () => ({ disposeTaskSyncRegistries: vi.fn() }));

let root: Root;
let clearQueries: MockInstance<() => void>;
let current: ReturnType<typeof useRouterAuthContext>;

const UseRouterAuthContext = () => {
  const context = useRouterAuthContext();
  useEffect(() => {
    current = context;
  });
  return null;
};

const renderLoading = () => {
  mockState = {
    auth: { isLoaded: false } as AuthState,
    user: { isLoaded: false } as UserState,
  };
  act(() => root.render(createElement(UseRouterAuthContext)));
};

const renderSession = (user: { id?: string; firstName: string | null } | null) => {
  const session = { isLoaded: true, isSignedIn: user !== null };
  mockState = {
    auth: { ...session, userId: user && (user.id ?? "user_1") } as AuthState,
    user: { ...session, user } as UserState,
  };
  act(() => root.render(createElement(UseRouterAuthContext)));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(router, "invalidate").mockResolvedValue();
  clearQueries = vi.spyOn(queryClient, "clear");
  vi.mocked(disposeTaskSyncRegistries).mockClear();
  vi.mocked(disposeRealtimeConnections).mockClear();
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useRouterAuthContext", () => {
  it("認証状態の読み込み中は、未ログインとして扱い、ルーターを更新しない", () => {
    renderLoading();
    expect(current).toEqual({ userId: null, hasNickname: false });
    expect(router.invalidate).not.toHaveBeenCalled();
    expect(clearQueries).not.toHaveBeenCalled();
  });

  it("ログインしていなければ、ユーザー ID を null、ユーザー名を未設定として返す", () => {
    renderSession(null);
    expect(current).toEqual({ userId: null, hasNickname: false });
  });

  it.each([null, ""])("ユーザー名が %j なら、未設定として返す", (firstName) => {
    renderSession({ firstName });
    expect(current).toEqual({ userId: "user_1", hasNickname: false });
  });

  it("ユーザー名が設定済みなら、ユーザー ID と設定済みを返す", () => {
    renderSession({ firstName: "たすおり" });
    expect(current).toEqual({ userId: "user_1", hasNickname: true });
  });

  it("認証状態の読み込みが終わったら、ルーターを更新する", () => {
    renderLoading();
    renderSession(null);
    expect(router.invalidate).toHaveBeenCalledTimes(1);
  });

  it("ログイン状態が変わったら、ルーターを更新する", () => {
    renderSession(null);
    vi.mocked(router.invalidate).mockClear();

    renderSession({ firstName: null });
    expect(router.invalidate).toHaveBeenCalledTimes(1);
  });

  it("ログアウトしたら、取ったデータを消し、タスクの同期とサーバーとの接続を止める", () => {
    renderSession({ firstName: "たすおり" });
    expect(clearQueries).not.toHaveBeenCalled();
    expect(disposeTaskSyncRegistries).not.toHaveBeenCalled();
    expect(disposeRealtimeConnections).not.toHaveBeenCalled();

    renderSession(null);
    expect(clearQueries).toHaveBeenCalledTimes(1);
    expect(disposeTaskSyncRegistries).toHaveBeenCalledTimes(1);
    expect(disposeRealtimeConnections).toHaveBeenCalledTimes(1);
  });

  it("ユーザー名を設定したら、ルーターを更新する", () => {
    renderSession({ firstName: null });
    vi.mocked(router.invalidate).mockClear();

    renderSession({ firstName: "たすおり" });
    expect(router.invalidate).toHaveBeenCalledTimes(1);
  });

  it("設定済みのユーザー名を変更しても、ルーターを更新しない", () => {
    renderSession({ firstName: "たすおり" });
    vi.mocked(router.invalidate).mockClear();

    renderSession({ firstName: "おりたす" });
    expect(router.invalidate).not.toHaveBeenCalled();
  });
});
