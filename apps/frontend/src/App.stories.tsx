import { StrictMode, useSyncExternalStore } from "react";
import { useAuth, useClerk, useSignIn, useUser } from "@clerk/react";
import type { StoryContext } from "@storybook/react-vite";
import { createMemoryHistory } from "@tanstack/react-router";
import { expect, fn, mocked, screen, spyOn, waitFor } from "storybook/test";
import preview from "../.storybook/preview.tsx";
import { acceptInvitation, fetchInvitations } from "./api/invitations.ts";
import { fetchMembers } from "./api/members.ts";
import { fetchTasks } from "./api/tasks.ts";
import { fetchWorkspaces } from "./api/workspaces.ts";
import { App } from "./App.tsx";
import { useWorkspace } from "./hooks/useWorkspace.ts";
import { createWorkspace } from "./pages/NewTeamPage/api/createWorkspace.ts";
import { queryClient } from "./queryClient.ts";
import { createRealtimeConnection } from "./realtime/createRealtimeConnection.ts";
import { router } from "./router.ts";
import { createReceivedInvitation } from "./test/createReceivedInvitation.ts";
import { createTask } from "./test/createTask.ts";

// 画面のコードは初めて開くときに変換される。CI では 10 秒を超えることがあるので、ストーリーの制限時間の外で済ませる
await Promise.all(
  Object.values(router.routesById).map(async (route) => router.loadRouteChunk(route)),
);

type ClerkValue = ReturnType<typeof useClerk>;
type AuthValue = ReturnType<typeof useAuth>;
type UserValue = ReturnType<typeof useUser>;
type SignInValue = ReturnType<typeof useSignIn>;
type MockState = { clerk: ClerkValue; auth: AuthValue; user: UserValue };

const team = { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" };
const otherTeam = { id: "workspace-2", name: "企画チーム", idPrefix: "PLN" };
const teamPath = (path: string) => `/teams/${team.id}${path}`;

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
    auth: { ...session, userId: user && (user.id ?? "user") } as AuthValue,
    user: { ...session, user } as UserValue,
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

// サーバーに保存されている所属チームの一覧。取得は、届いた時点の値を返す。
// hold を呼ぶと、その後に始まった取得は、release を呼ぶまで返らない
const serveWorkspaces = (initial: (typeof team)[]) => {
  const server = { workspaces: initial };
  let released = Promise.resolve();
  let release = () => {};
  mocked(fetchWorkspaces).mockImplementation(async () => {
    const snapshot = server.workspaces;
    await released;
    return snapshot;
  });
  return {
    server,
    hold: () => {
      released = new Promise((resolve) => {
        release = resolve;
      });
    },
    release: () => {
      release();
      released = Promise.resolve();
    },
  };
};

const meta = preview.meta({
  component: App,
  parameters: { layout: "fullscreen" },
  beforeEach: async () => {
    mocked(useClerk).mockImplementation(useMockClerk);
    mocked(useAuth).mockImplementation(useMockAuth);
    mocked(useUser).mockImplementation(useMockUser);
    mocked(useSignIn).mockReturnValue({ signIn: {} } as SignInValue);
    mocked(fetchWorkspaces).mockResolvedValue([team]);
    mocked(fetchInvitations).mockResolvedValue([]);
    mocked(fetchTasks).mockResolvedValue([]);
    mocked(fetchMembers).mockResolvedValue({
      members: [],
      invitations: [],
      seats: { used: 0, limit: 10 },
    });
    localStorage.clear();
    // 前のストーリーで差し替えた戻り値を残さない
    mocked(useWorkspace).mockReset();
    openPath("/");
  },
});

export const LoadingToTeam = meta.story({
  name: "認証状態を読み込み中は読み込み中と表示し、白画面を挟まずにチームの画面へ切り替える",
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
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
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
  name: "ユーザー名が未設定なら設定画面を表示し、設定するとチームの画面へ進む",
  beforeEach: () => {
    mockSession({ firstName: null });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/account-setup", heading: "ユーザー名の設定" });

    mockSession({ firstName: "たすおり" });
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
  },
});

export const SignOut = meta.story({
  name: "ログアウトしたら、ログイン画面を表示する",
  beforeEach: () => {
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });

    // ログアウト中は、Clerk が読み込み済みのまま認証状態だけが一時的に未確定になる
    mockClerk("ready");
    await waitFor(() => expect(canvas.queryByText("たすおり")).not.toBeInTheDocument());
    await expect(canvas.getByRole("button", { name: "ログアウト" })).toBeVisible();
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

export const TaskList = meta.story({
  name: "サイドバーから全タスクとマイタスクを切り替え、絞り込みは URL に残す",
  beforeEach: () => {
    mocked(useWorkspace).mockReturnValue({
      ...team,
      members: [],
      tasks: [
        createTask(12, { title: "ログイン機能の実装", assigneeId: "user" }),
        createTask(13, { title: "ログイン画面の作成", status: "done" }),
      ],
    });
    openPath(teamPath("/my-tasks"));
    mockSession({ id: "user", firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: teamPath("/my-tasks"), heading: "マイタスク" });
    await userEvent.click(canvas.getByRole("link", { name: "全タスク" }));
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
    await expect(canvas.getByRole("link", { name: "全タスク" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(canvas.getAllByRole("rowheader")).toHaveLength(2);

    await userEvent.type(canvas.getByRole("searchbox"), "画面");
    await waitFor(() => expect(router.state.location.search).toEqual({ keyword: "画面" }));

    await userEvent.click(canvas.getByRole("link", { name: "マイタスク" }));
    await expectPage(canvas, { path: teamPath("/my-tasks"), heading: "マイタスク" });
    await expect(canvas.getAllByRole("rowheader")).toHaveLength(1);

    router.history.back();
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
    await expect(canvas.getByRole("searchbox")).toHaveValue("画面");
  },
});

export const TaskDetail = meta.story({
  name: "一覧からタスクを開き、戻ると絞り込み・開閉・選んだ行を元に戻す",
  beforeEach: () => {
    mocked(useWorkspace).mockReturnValue({
      ...team,
      members: [],
      tasks: [
        createTask(12, { title: "ログイン機能の実装", assigneeId: "user" }),
        createTask(13, {
          title: "ログイン画面の作成",
          assigneeId: "user",
          parentTaskId: "task-12",
        }),
        createTask(15, { title: "ログの確認", assigneeId: "user" }),
        createTask(16, { title: "データの準備", assigneeId: "user" }),
      ],
    });
    openPath(teamPath("/my-tasks?keyword=ログ"));
    mockSession({ id: "user", firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    const expectRestored = async () => {
      await expectPage(canvas, { path: teamPath("/my-tasks"), heading: "マイタスク" });
      await waitFor(() =>
        expect(canvas.getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual([
          "ログイン機能の実装",
          "ログの確認",
        ]),
      );
      await expect(canvas.getByRole("searchbox")).toHaveValue("ログ");
      await waitFor(() => expect(canvas.getByRole("row", { name: "ログの確認" })).toHaveFocus());
      await userEvent.keyboard("k");
      await expect(canvas.getByRole("row", { name: /ログイン機能の実装/ })).toHaveFocus();
      await userEvent.keyboard("j");
      await expect(canvas.getByRole("row", { name: "ログの確認" })).toHaveFocus();
    };

    await expectPage(canvas, { path: teamPath("/my-tasks"), heading: "マイタスク" });
    await userEvent.click(await canvas.findByRole("button", { name: /^折りたたむ/ }));
    await waitFor(() => expect(canvas.getAllByRole("rowheader")).toHaveLength(2));

    await userEvent.click(canvas.getByRole("rowheader", { name: "ログの確認" }));
    await expectPage(canvas, { path: teamPath("/tasks/task-15"), heading: "ログの確認" });
    await userEvent.keyboard("{Escape}");
    await expectRestored();

    await userEvent.keyboard("{Enter}");
    await expectPage(canvas, { path: teamPath("/tasks/task-15"), heading: "ログの確認" });
    await userEvent.click(canvas.getByRole("link", { name: "一覧に戻る" }));
    await expectRestored();

    await userEvent.keyboard("{Enter}");
    await expectPage(canvas, { path: teamPath("/tasks/task-15"), heading: "ログの確認" });
    router.history.back();
    await expectRestored();
  },
});

export const ParentAndChildTasks = meta.story({
  name: "親子のタスクを行き来しても、開いたときの一覧に戻る",
  beforeEach: () => {
    mocked(useWorkspace).mockReturnValue({
      ...team,
      members: [],
      tasks: [
        createTask(12, { title: "ログイン機能の実装", assigneeId: "user" }),
        createTask(13, { title: "ログイン画面の作成", parentTaskId: "task-12" }),
      ],
    });
    openPath(teamPath("/my-tasks"));
    mockSession({ id: "user", firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("rowheader", { name: "ログイン機能の実装" }));
    await expectPage(canvas, { path: teamPath("/tasks/task-12"), heading: "ログイン機能の実装" });
    await userEvent.click(canvas.getByRole("link", { name: "ログイン画面の作成" }));
    await expectPage(canvas, { path: teamPath("/tasks/task-13"), heading: "ログイン画面の作成" });
    await userEvent.click(canvas.getByRole("link", { name: "一覧に戻る" }));
    await expectPage(canvas, { path: teamPath("/my-tasks"), heading: "マイタスク" });
    await waitFor(() =>
      expect(canvas.getByRole("row", { name: "ログイン機能の実装" })).toHaveFocus(),
    );
  },
});

export const StartWithLastTeam = meta.story({
  name: "チームを開くと覚えておき、次に / を開いたときはそのチームへ移る",
  beforeEach: () => {
    mocked(fetchWorkspaces).mockResolvedValue([team, otherTeam]);
    openPath("/teams/workspace-2/tasks");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/teams/workspace-2/tasks", heading: "全タスク" });

    await router.navigate({ to: "/" });
    await expectPage(canvas, { path: "/teams/workspace-2/tasks", heading: "全タスク" });
  },
});

export const StartWithoutTeam = meta.story({
  name: "所属チームがなければ、/ からチームを作る画面へ移る",
  beforeEach: () => {
    mocked(fetchWorkspaces).mockResolvedValue([]);
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: "/teams/new", heading: "チームを作成" });
  },
});

export const TeamsRoot = meta.story({
  name: "/teams を開いたら、/ と同じく振り分ける",
  beforeEach: () => {
    openPath("/teams");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
  },
});

export const TeamRoot = meta.story({
  name: "チームの URL だけを開いたら、そのチームの全タスクへ移る",
  beforeEach: () => {
    openPath(teamPath(""));
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
  },
});

export const TeamNotFound = meta.story({
  name: "所属していないチームの URL なら、チームが見つからないと表示し、チームの中の項目を出さない",
  beforeEach: () => {
    openPath("/teams/workspace-2/tasks");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, {
      path: "/teams/workspace-2/tasks",
      heading: "チームが見つかりません",
    });
    await expect(canvas.queryByRole("link", { name: "全タスク" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "ホームに戻る" })).toHaveAttribute("href", "/");
  },
});

export const LeftTeamWhileOpen = meta.story({
  name: "開いている間にチームから外れたと分かったら、チームが見つからないと表示する",
  beforeEach: () => {
    openPath(teamPath("/tasks"));
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas }) => {
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });

    mocked(fetchWorkspaces).mockResolvedValue([]);
    await queryClient.invalidateQueries();
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "チームが見つかりません" });
  },
});

export const CreateTeam = meta.story({
  name: "チームを作ると、そのチームの全タスクを開く",
  beforeEach: () => {
    mocked(createWorkspace).mockImplementation(async () => {
      mocked(fetchWorkspaces).mockResolvedValue([team, otherTeam]);
      return otherTeam;
    });
    openPath("/teams/new");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: "/teams/new", heading: "チームを作成" });

    await userEvent.type(canvas.getByLabelText("チーム名"), "企画チーム");
    await userEvent.type(canvas.getByLabelText("ID の接頭辞"), "PLN");
    await userEvent.click(canvas.getByRole("button", { name: "作成する" }));
    await expectPage(canvas, { path: "/teams/workspace-2/tasks", heading: "全タスク" });
    await expect(canvas.getByRole("link", { name: "全タスク" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  },
});

export const AcceptInvitation = meta.story({
  name: "所属チームがない人が届いた招待に参加すると、そのチームの全タスクを開く",
  beforeEach: () => {
    mocked(fetchWorkspaces).mockResolvedValue([]);
    mocked(fetchInvitations).mockResolvedValue([
      createReceivedInvitation(1, { workspace: { id: team.id, name: team.name } }),
    ]);
    mocked(acceptInvitation).mockImplementation(async () => {
      mocked(fetchWorkspaces).mockResolvedValue([team]);
      return team;
    });
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: "/teams/new", heading: "チームを作成" });

    await userEvent.click(await canvas.findByRole("button", { name: "制作チームに参加する" }));
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
    await expect(canvas.getByRole("button", { name: "制作チーム" })).toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("link", { name: /届いた招待/ })).not.toBeInTheDocument(),
    );
  },
});

let workspacesServer: ReturnType<typeof serveWorkspaces>;

// 保存が確定する前に一覧の取得が始まり、応答の後に終わる
const holdStaleWorkspaces = async (joinedTeam: typeof team) => {
  workspacesServer.hold();
  void queryClient.invalidateQueries({ queryKey: ["workspaces"], exact: true });
  await waitFor(() => expect(queryClient.isFetching({ queryKey: ["workspaces"] })).toBe(1));
  workspacesServer.server.workspaces = [{ ...otherTeam, name: "新しい名前" }, joinedTeam];
};

const expectStaysOpen = async (
  canvas: StoryContext["canvas"],
  userEvent: StoryContext["userEvent"],
) => {
  await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
  workspacesServer.release();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });

  await userEvent.click(canvas.getByRole("button", { name: "制作チーム" }));
  await waitFor(() =>
    expect(screen.getAllByRole("menuitemradio").map(({ textContent }) => textContent)).toEqual([
      "新しい名前",
      "制作チーム",
    ]),
  );
};

export const CreateTeamWithStaleList = meta.story({
  name: "チームを作る前に始まった一覧の取得が後から終わっても、作ったチームを開いたままにし、ほかのチームの変更も反映する",
  beforeEach: () => {
    workspacesServer = serveWorkspaces([otherTeam]);
    mocked(createWorkspace).mockImplementation(async () => {
      await holdStaleWorkspaces(team);
      return team;
    });
    openPath("/teams/new");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("チーム名"), "制作チーム");
    await userEvent.type(canvas.getByLabelText("ID の接頭辞"), "TSK");
    await userEvent.click(canvas.getByRole("button", { name: "作成する" }));
    await expectStaysOpen(canvas, userEvent);
  },
});

export const AcceptInvitationWithStaleList = meta.story({
  name: "参加する前に始まった一覧の取得が後から終わっても、参加したチームを開いたままにし、ほかのチームの変更も反映する",
  beforeEach: () => {
    workspacesServer = serveWorkspaces([otherTeam]);
    mocked(fetchInvitations).mockResolvedValue([
      createReceivedInvitation(1, { workspace: { id: team.id, name: team.name } }),
    ]);
    mocked(acceptInvitation).mockImplementation(async () => {
      await holdStaleWorkspaces(team);
      return team;
    });
    openPath("/invitations");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "制作チームに参加する" }));
    await expectStaysOpen(canvas, userEvent);
  },
});

export const RealtimeChange = meta.story({
  name: "サーバーとの接続を 1 つだけ始め、届いた通知を画面に反映する",
  beforeEach: () => {
    mocked(createRealtimeConnection).mockClear();
    openPath(teamPath("/tasks"));
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
    await userEvent.click(canvas.getByRole("link", { name: "アカウント設定" }));
    await expectPage(canvas, { path: "/settings", heading: "アカウント設定" });
    await expect(createRealtimeConnection).toHaveBeenCalledOnce();
    const [{ onChange }] = mocked(createRealtimeConnection).mock.calls[0];

    mocked(fetchWorkspaces).mockResolvedValue([{ ...team, name: "新しい名前" }]);
    onChange({ type: "changed", workspaceId: team.id, target: "workspaces" });
    await expect(await canvas.findByRole("button", { name: "新しい名前" })).toBeVisible();
  },
});

export const ActiveViewers = meta.story({
  name: "開いている画面をサーバーに伝え、一覧では同じチーム、詳細では同じタスクを開いている人を出す",
  beforeEach: () => {
    mocked(createRealtimeConnection).mockClear();
    mocked(createRealtimeConnection).mockReturnValue({ send: fn(), dispose: () => {} });
    mocked(useWorkspace).mockReturnValue({
      ...team,
      members: [
        { id: "user", name: "たすおり", imageUrl: "" },
        { id: "sato", name: "佐藤", imageUrl: "" },
        { id: "tanaka", name: "田中", imageUrl: "" },
      ],
      tasks: [
        createTask(1, { title: "ログイン機能の実装" }),
        createTask(2, { title: "テスト用データの準備" }),
      ],
    });
    openPath(teamPath("/tasks"));
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: teamPath("/tasks"), heading: "全タスク" });
    const { calls, results } = mocked(createRealtimeConnection).mock;
    const [{ onPresence, onDisconnect }] = calls[0];
    const { send } = results[0].value as ReturnType<typeof createRealtimeConnection>;
    await expect(canvas.queryByText(/閲覧中/)).not.toBeInTheDocument();

    onPresence({
      type: "presence",
      workspaceId: team.id,
      viewers: [
        { userId: "user", taskId: null },
        { userId: "sato", taskId: "task-1" },
        { userId: "tanaka", taskId: "task-2" },
      ],
    });
    await expect(await canvas.findByText(/閲覧中/)).toHaveTextContent("佐藤ほか 1 人が閲覧中");

    await userEvent.click(canvas.getByRole("rowheader", { name: "テスト用データの準備" }));
    await expect(await canvas.findByRole("textbox", { name: "タスク名" })).toHaveValue(
      "テスト用データの準備",
    );
    await expect(canvas.getByText(/閲覧中/)).toHaveTextContent("田中が閲覧中");
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith({
        type: "viewing",
        workspaceId: team.id,
        taskId: "task-2",
      }),
    );

    onDisconnect();
    await waitFor(() => expect(canvas.queryByText(/閲覧中/)).not.toBeInTheDocument());

    mocked(useWorkspace).mockReturnValue({ ...mocked(useWorkspace)(team.id), tasks: [] });
    onPresence({
      type: "presence",
      workspaceId: team.id,
      viewers: [{ userId: "tanaka", taskId: "task-2" }],
    });
    await expect(await canvas.findByText("タスクが見つかりません")).toBeVisible();
    await expect(canvas.queryByText(/閲覧中/)).not.toBeInTheDocument();
  },
});

export const OpenInvitations = meta.story({
  name: "サイドバーから、届いた招待を開く",
  beforeEach: () => {
    mocked(fetchInvitations).mockResolvedValue([createReceivedInvitation(2)]);
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "届いた招待（1 件）" }));
    await expectPage(canvas, { path: "/invitations", heading: "届いた招待" });
    await expect(canvas.getByRole("button", { name: "チーム 2に参加する" })).toBeVisible();
  },
});

export const TeamSettings = meta.story({
  name: "サイドバーからチーム設定を開き、チームから外れたと分かったら、チームが見つからないと表示する",
  beforeEach: () => {
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "チーム設定" }));
    await expectPage(canvas, { path: teamPath("/settings"), heading: "チーム設定" });

    mocked(fetchWorkspaces).mockResolvedValue([]);
    await queryClient.invalidateQueries();
    await expectPage(canvas, { path: teamPath("/settings"), heading: "チームが見つかりません" });
  },
});

export const SwitchTeam = meta.story({
  name: "サイドバーでチームを切り替えると、絞り込みを引き継がずにそのチームの全タスクを開く",
  beforeEach: () => {
    mocked(fetchWorkspaces).mockResolvedValue([team, otherTeam]);
    openPath(teamPath("/my-tasks?keyword=ログ"));
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: teamPath("/my-tasks"), heading: "マイタスク" });
    await userEvent.click(canvas.getByRole("button", { name: "制作チーム" }));
    await expect(await screen.findByRole("menuitemradio", { name: "制作チーム" })).toBeChecked();

    await userEvent.click(screen.getByRole("menuitemradio", { name: "企画チーム" }));
    await expectPage(canvas, { path: "/teams/workspace-2/tasks", heading: "全タスク" });
    await expect(router.state.location.search).toEqual({});
    await expect(canvas.getByRole("button", { name: "企画チーム" })).toBeVisible();
  },
});

export const KeepTeamOutsideTeam = meta.story({
  name: "設定などチームの外の画面へ移っても、最後に開いたチームをサイドバーに出したままにする",
  beforeEach: () => {
    mocked(fetchWorkspaces).mockResolvedValue([team, otherTeam]);
    openPath("/teams/workspace-2/tasks");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: "/teams/workspace-2/tasks", heading: "全タスク" });

    await userEvent.click(canvas.getByRole("link", { name: "アカウント設定" }));
    await expectPage(canvas, { path: "/settings", heading: "アカウント設定" });
    await expect(canvas.getByRole("button", { name: "企画チーム" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "全タスク" })).toHaveAttribute(
      "href",
      "/teams/workspace-2/tasks",
    );
    await expect(canvas.getByRole("link", { name: "全タスク" })).not.toHaveAttribute(
      "aria-current",
    );
  },
});

export const CreateTeamFromSwitcher = meta.story({
  name: "所属チームがなければ「チームを選択」と出し、そこからチームを作る画面へ移れる",
  beforeEach: () => {
    mocked(fetchWorkspaces).mockResolvedValue([]);
    openPath("/settings");
    mockSession({ firstName: "たすおり" });
  },
  play: async ({ canvas, userEvent }) => {
    await expectPage(canvas, { path: "/settings", heading: "アカウント設定" });
    await expect(canvas.queryByRole("link", { name: "全タスク" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "チームを選択" }));

    await userEvent.click(await screen.findByRole("menuitem", { name: "チームを作成" }));
    await expectPage(canvas, { path: "/teams/new", heading: "チームを作成" });
  },
});

export const Settings = meta.story({
  name: "サイドバーから設定を開き、ユーザー名を保存すると、設定画面のままサイドバーに反映する",
  beforeEach: () => {
    mockSession({
      firstName: "たすおり",
      update: async ({ firstName }) => mockSession({ firstName }),
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "アカウント設定" }));
    await expectPage(canvas, { path: "/settings", heading: "アカウント設定" });
    await expect(canvas.getByRole("link", { name: "アカウント設定" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const field = canvas.getByLabelText("ユーザー名");
    await userEvent.clear(field);
    await userEvent.type(field, "おりたす");
    await userEvent.click(canvas.getByRole("button", { name: "保存する" }));
    await expect(await canvas.findByText("おりたす")).toBeVisible();
    await expect(await canvas.findByRole("status")).toHaveTextContent("ユーザー名を保存しました。");
    await expectPage(canvas, { path: "/settings", heading: "アカウント設定" });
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
