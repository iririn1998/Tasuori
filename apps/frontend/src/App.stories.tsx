import { StrictMode, useSyncExternalStore } from "react";
import { useAuth, useClerk, useSignIn, useUser } from "@clerk/react";
import type { StoryContext } from "@storybook/react-vite";
import { createMemoryHistory } from "@tanstack/react-router";
import { expect, fn, mocked, spyOn, waitFor } from "storybook/test";
import preview from "../.storybook/preview.tsx";
import { App } from "./App.tsx";
import { useWorkspace } from "./hooks/useWorkspace.ts";
import { router } from "./router.ts";
import { createTask } from "./test/createTask.ts";

type ClerkValue = ReturnType<typeof useClerk>;
type AuthValue = ReturnType<typeof useAuth>;
type UserValue = ReturnType<typeof useUser>;
type SignInValue = ReturnType<typeof useSignIn>;
type MockState = { clerk: ClerkValue; auth: AuthValue; user: UserValue };

const storeListeners = new Set<() => void>();
let mockState: MockState;

const subscribeStore = (listener: () => void) => {
  storeListeners.add(listener);
  return () => storeListeners.delete(listener);
};

const setMockState = (state: MockState) => {
  mockState = state;
  for (const listener of storeListeners) {
    listener();
  }
};

const useMockState = () => useSyncExternalStore(subscribeStore, () => mockState);
const useMockClerk = () => useMockState().clerk;
const useMockAuth = () => useMockState().auth;
const useMockUser = () => useMockState().user;

const mockClerk = (status: ClerkValue["status"]) => {
  setMockState({
    clerk: { status } as ClerkValue,
    auth: { isLoaded: false } as AuthValue,
    user: { isLoaded: false } as UserValue,
  });
};

type MockUser = {
  id?: string;
  firstName: string | null;
  update?: (params: { firstName: string }) => Promise<void>;
};

const mockSession = (user: MockUser | null) => {
  const session = { isLoaded: true, isSignedIn: user !== null };
  setMockState({
    clerk: { status: "ready" } as ClerkValue,
    auth: session as AuthValue,
    user: { ...session, user } as unknown as UserValue,
  });
};

const openPath = (path: string) => {
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
};

const expectPage = async (
  canvas: StoryContext["canvas"],
  { path, heading }: { path: string; heading: string },
) => {
  await waitFor(() => expect(router.state.location.pathname).toBe(path));
  await expect(await canvas.findByRole("heading", { level: 1, name: heading })).toBeVisible();
};

const expectLoading = async (canvas: StoryContext["canvas"]) => {
  await expect(await canvas.findByRole("progressbar", { name: "読み込み中" })).toBeVisible();
};

const meta = preview.meta({
  component: App,
  parameters: { layout: "fullscreen" },
  beforeEach: async () => {
    mocked(useClerk).mockImplementation(useMockClerk);
    mocked(useAuth).mockImplementation(useMockAuth);
    mocked(useUser).mockImplementation(useMockUser);
    mocked(useSignIn).mockReturnValue({ signIn: {} } as SignInValue);
    openPath("/");
    // 画面の読み込み時間で待機がタイムアウトしないよう、先に読み込んでおく
    await Promise.all(
      Object.values(router.routesById).map(async (route) => router.loadRouteChunk(route)),
    );
  },
});

export const LoadingToHome = meta.story({
  name: "認証状態を読み込み中は読み込み中と表示し、白画面を挟まずにホームへ切り替える",
  render: () => (
    <StrictMode>
      <App />
    </StrictMode>
  ),
  beforeEach: () => {
    mockClerk("loading");
  },
  play: async ({ canvas, canvasElement }) => {
    await expectLoading(canvas);

    const handleBlank = fn();
    const observer = new MutationObserver(() => {
      if (canvasElement.textContent === "") {
        handleBlank();
      }
    });
    observer.observe(canvasElement, { childList: true, subtree: true });

    mockSession({ firstName: "たすおり" });
    await expectPage(canvas, { path: "/", heading: "ホーム" });
    observer.disconnect();
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    await expect(handleBlank).not.toHaveBeenCalled();
  },
});

export const LoadingToError = meta.story({
  name: "認証状態の読み込みに失敗したら、エラー画面に切り替える",
  beforeEach: () => {
    mockClerk("loading");
  },
  play: async ({ canvas }) => {
    await expectLoading(canvas);

    mockClerk("error");
    await expect(
      await canvas.findByRole("heading", { name: "エラーが発生しました" }),
    ).toBeVisible();
  },
});

export const SignIn = meta.story({
  name: "未ログインならログイン画面を表示し、ログインするとユーザー名の設定へ進む",
  beforeEach: () => {
    mockSession(null);
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/login", heading: "ログイン" });

    mockSession({ firstName: null });
    await expectPage(canvas, { path: "/account-setup", heading: "ユーザー名の設定" });
  },
});

export const SetNickname = meta.story({
  name: "ユーザー名が未設定なら設定画面を表示し、設定するとホームへ進む",
  beforeEach: () => {
    mockSession({ firstName: null });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/account-setup", heading: "ユーザー名の設定" });

    mockSession({ firstName: "たすおり" });
    await expectPage(canvas, { path: "/", heading: "ホーム" });
  },
});

export const SignOut = meta.story({
  name: "ログアウトしたら、ログイン画面を表示する",
  beforeEach: () => {
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/", heading: "ホーム" });

    // ログアウト中は、Clerk が読み込み済みのまま認証状態だけが一時的に未確定になる
    mockClerk("ready");
    await router.navigate({ href: "/login" });

    mockSession(null);
    await expectPage(canvas, { path: "/login", heading: "ログイン" });
  },
});

export const AccountSetupSignedOut = meta.story({
  name: "未ログインなら、ユーザー名の設定画面を開いてもログイン画面へ移動する",
  beforeEach: () => {
    openPath("/account-setup");
    mockSession(null);
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/login", heading: "ログイン" });
  },
});

export const AccountSettings = meta.story({
  name: "サイドバーのユーザー名からユーザー情報の変更画面を開き、変更した名前をサイドバーに反映する",
  beforeEach: () => {
    const update = async ({ firstName }: { firstName: string }) => {
      mockSession({ firstName, update });
    };
    mockSession({ firstName: "たすおり", update });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "たすおり" }));
    await expectPage(canvas, { path: "/account-settings", heading: "ユーザー情報の変更" });

    const nickname = canvas.getByLabelText("ユーザー名");
    await userEvent.clear(nickname);
    await userEvent.type(nickname, "新しい名前");
    await userEvent.click(canvas.getByRole("button", { name: "変更する" }));
    await expect(await canvas.findByRole("link", { name: "新しい名前" })).toBeVisible();
    await expect(router.state.location.pathname).toBe("/account-settings");
  },
});

export const AccountSettingsSignedOut = meta.story({
  name: "未ログインなら、ユーザー情報の変更画面を開いてもログイン画面へ移動する",
  beforeEach: () => {
    openPath("/account-settings");
    mockSession(null);
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/login", heading: "ログイン" });
  },
});

export const TaskList = meta.story({
  name: "サイドバーから全タスクとマイタスクを切り替え、絞り込みは URL に残す",
  beforeEach: () => {
    mocked(useWorkspace).mockReturnValue({
      idPrefix: "TSK",
      members: [],
      tags: [],
      tasks: [
        createTask(12, { title: "ログイン機能の実装", assigneeId: "user" }),
        createTask(13, { title: "ログイン画面の作成", status: "done" }),
      ],
    });
    mockSession({ id: "user", firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "全タスク" }));
    await expectPage(canvas, { path: "/tasks", heading: "全タスク" });
    await expect(canvas.getByRole("link", { name: "全タスク" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(canvas.getAllByRole("rowheader")).toHaveLength(2);

    await userEvent.click(canvas.getByRole("checkbox", { name: "状態別に表示" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ groupByStatus: true }));

    await userEvent.click(canvas.getByRole("link", { name: "マイタスク" }));
    await expectPage(canvas, { path: "/my-tasks", heading: "マイタスク" });
    await expect(canvas.getAllByRole("rowheader")).toHaveLength(1);

    router.history.back();
    await expectPage(canvas, { path: "/tasks", heading: "全タスク" });
    await expect(canvas.getByRole("checkbox", { name: "状態別に表示" })).toBeChecked();
  },
});

export const CloseSnackbarOnNavigate = meta.story({
  name: "通知を表示したまま別の画面へ移動すると、通知を閉じる",
  beforeEach: () => {
    mocked(useSignIn).mockReturnValue({
      signIn: { password: fn(() => Promise.resolve({ error: new Error("error") })) },
    } as unknown as SignInValue);
    mockSession(null);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user@example.com");
    await userEvent.type(canvas.getByLabelText("パスワード"), "password123");
    await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));
    await expect(await canvas.findByRole("alert")).toBeVisible();

    await userEvent.click(canvas.getByRole("link", { name: "パスワードをお忘れの場合" }));
    await expectPage(canvas, { path: "/password-reset", heading: "パスワードの再設定" });
    await waitFor(() => expect(canvas.queryByRole("alert")).not.toBeInTheDocument());
  },
});

export const RenderError = meta.story({
  name: "画面の表示中にエラーが起きたら、エラー画面を表示する",
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    spyOn(console, "warn").mockImplementation(() => {});
    mocked(useSignIn).mockImplementation(() => {
      throw new Error("render failed");
    });
    mockSession(null);
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: "エラーが発生しました" }),
    ).toBeVisible();
  },
});
