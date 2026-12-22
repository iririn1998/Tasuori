import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useAuth, useClerk, useUser } from "@clerk/react";
import { App } from "./App.tsx";
import { router } from "./router.ts";

vi.mock("@clerk/react", () => ({
  useAuth: vi.fn(),
  useClerk: vi.fn(),
  useSignIn: () => ({ signIn: {} }),
  useUser: vi.fn(),
}));

const mockClerk = (status: ReturnType<typeof useClerk>["status"]) => {
  vi.mocked(useClerk).mockReturnValue({ status } as ReturnType<typeof useClerk>);
  vi.mocked(useAuth).mockReturnValue({ isLoaded: false } as ReturnType<typeof useAuth>);
  vi.mocked(useUser).mockReturnValue({ isLoaded: false } as ReturnType<typeof useUser>);
};

const mockSession = (user: { firstName: string | null } | null) => {
  mockClerk("ready");
  const session = { isLoaded: true, isSignedIn: user !== null };
  vi.mocked(useAuth).mockReturnValue(session as ReturnType<typeof useAuth>);
  vi.mocked(useUser).mockReturnValue({ ...session, user } as ReturnType<typeof useUser>);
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
  it("Clerk の読み込み中は、何も表示しない", async () => {
    mockClerk("loading");
    await act(async () => root.render(<App />));
    expect(container.innerHTML).toBe("");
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

    mockSession({ firstName: "たすおり" });
    await act(async () => root.render(<App />));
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
    mockClerk("ready");
    await act(async () => root.render(<App />));
    await act(async () => router.navigate({ href: "/login" }));

    mockSession(null);
    await act(async () => root.render(<App />));
    await expectPage("/login", "ログイン");
  });

  it("ログインしていなければ、設定画面を開いてもログイン画面を表示する", async () => {
    mockSession(null);
    router.history.push("/account-setup");
    await act(async () => root.render(<App />));
    await expectPage("/login", "ログイン");
  });
});
