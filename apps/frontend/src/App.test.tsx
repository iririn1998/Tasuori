import { StrictMode, act, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { useAuth, useClerk, useUser } from "@clerk/react";
import { App } from "./App.tsx";
import { router } from "./router.ts";

type Clerk = ReturnType<typeof useClerk>;
type ClerkStatus = Clerk["status"];
type StatusListener = (status: ClerkStatus) => void;
type AuthState = ReturnType<typeof useAuth>;
type UserState = ReturnType<typeof useUser>;

const storeListeners = new Set<() => void>();
let mockState: { clerk: Clerk; auth: AuthState; user: UserState };

const subscribeStore = (listener: () => void) => {
  storeListeners.add(listener);
  return () => storeListeners.delete(listener);
};

const notifyStore = () => {
  for (const listener of storeListeners) {
    listener();
  }
};

const useMockState = () => useSyncExternalStore(subscribeStore, () => mockState);

vi.mock("@clerk/react", () => ({
  useAuth: () => useMockState().auth,
  useClerk: () => useMockState().clerk,
  useSignIn: () => ({ signIn: {} }),
  useUser: () => useMockState().user,
}));

const mockClerk = (initialStatus: ClerkStatus) => {
  const listeners: StatusListener[] = [];
  const clerk = {
    status: initialStatus,
    on: vi.fn((_event: "status", handler: StatusListener, opt?: { notify: boolean }) => {
      listeners.push(handler);
      if (opt?.notify) {
        handler(clerk.status);
      }
    }),
    off: vi.fn((_event: "status", handler: StatusListener) => {
      const index = listeners.indexOf(handler);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    }),
  };

  mockState = {
    clerk: clerk as unknown as Clerk,
    auth: { isLoaded: false } as AuthState,
    user: { isLoaded: false } as UserState,
  };
  notifyStore();

  const emitStatus = (nextStatus: ClerkStatus) => {
    clerk.status = nextStatus;
    listeners.map((listener) => listener(nextStatus));
    mockState = { ...mockState };
    notifyStore();
  };

  return { clerk, emitStatus };
};

const setSessionState = (user: { firstName: string | null } | null) => {
  const session = { isLoaded: true, isSignedIn: user !== null };
  mockState = {
    ...mockState,
    auth: session as AuthState,
    user: { ...session, user } as UserState,
  };
  notifyStore();
};

const mockSession = (user: { firstName: string | null } | null) => {
  mockClerk("ready");
  setSessionState(user);
};

const expectPage = async (pathname: string, heading: string) => {
  await vi.waitFor(() => {
    expect(container.querySelector("h1")?.textContent).toBe(heading);
    expect(window.location.pathname).toBe(pathname);
  });
};

let container: HTMLDivElement;
let root: Root;

// 画面の読み込み時間で waitFor がタイムアウトしないよう、先に読み込んでおく
beforeAll(async () => {
  await Promise.all(
    Object.values(router.routesById).map(async (route) => router.loadRouteChunk(route)),
  );
});

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("Clerk の読み込み中は、ローディング画面を表示し、読み込み完了後に画面を表示する", async () => {
    const { clerk, emitStatus } = mockClerk("loading");
    router.history.push("/");
    await act(async () =>
      root.render(
        <StrictMode>
          <App />
        </StrictMode>,
      ),
    );
    expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-label")).toBe(
      "読み込み中",
    );
    expect(clerk.on).toHaveBeenCalledTimes(1);

    await act(async () => emitStatus("loading"));
    expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-label")).toBe(
      "読み込み中",
    );

    const trailingListener = vi.fn();
    clerk.on("status", trailingListener);

    await act(async () => {
      setSessionState({ firstName: "たすおり" });
      emitStatus("ready");
    });
    await expectPage("/", "ホーム");
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(trailingListener).toHaveBeenCalledWith("ready");
    expect(clerk.off).toHaveBeenCalledTimes(1);
  });

  it("Clerk の読み込み中に失敗したら、ローディング画面から 500 画面へ切り替わる", async () => {
    const { emitStatus } = mockClerk("loading");
    await act(async () => root.render(<App />));
    expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-label")).toBe(
      "読み込み中",
    );

    await act(async () => emitStatus("error"));
    await vi.waitFor(() => {
      expect(container.querySelector("h1")?.textContent).toBe("エラーが発生しました");
    });
  });

  it("Clerk の読み込みに失敗したら、500 画面を表示する", async () => {
    mockClerk("error");
    await act(async () => root.render(<App />));
    await vi.waitFor(() => {
      expect(container.querySelector("h1")?.textContent).toBe("エラーが発生しました");
    });
  });

  it("ユーザー名が未設定なら設定画面を表示し、設定したらホームへ移る", async () => {
    mockSession({ firstName: null });
    router.history.push("/");
    await act(async () => root.render(<App />));
    await expectPage("/account-setup", "ユーザー名の設定");

    await act(async () => mockSession({ firstName: "たすおり" }));
    await expectPage("/", "ホーム");
  });

  it("ユーザー名が設定済みなら、設定画面を開いてもホームを表示する", async () => {
    mockSession({ firstName: "たすおり" });
    router.history.push("/account-setup");
    await act(async () => root.render(<App />));
    await expectPage("/", "ホーム");
  });

  it("ログアウトしたら、ログイン画面を表示する", async () => {
    mockSession({ firstName: "たすおり" });
    router.history.push("/");
    await act(async () => root.render(<App />));
    await expectPage("/", "ホーム");

    // ログアウト中は、Clerk が読み込み済みのまま認証状態だけが一時的に未確定になる
    await act(async () => mockClerk("ready"));
    await act(async () => router.navigate({ href: "/login" }));

    await act(async () => mockSession(null));
    await expectPage("/login", "ログイン");
  });

  it("ログインしていなければ、設定画面を開いてもログイン画面を表示する", async () => {
    mockSession(null);
    router.history.push("/account-setup");
    await act(async () => root.render(<App />));
    await expectPage("/login", "ログイン");
  });
});
