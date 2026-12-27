import { useAuth, useUser } from "@clerk/react";
import { expect, fn, mocked, screen, waitFor } from "storybook/test";
import { fetchInvitations } from "@/api/invitations.ts";
import { fetchWorkspaces } from "@/api/workspaces.ts";
import { clearOutboxes, countOutboxes } from "@/sync/outbox.ts";
import { createReceivedInvitation } from "@/test/createReceivedInvitation.ts";
import preview from "../../../.storybook/preview.tsx";
import {
  DEFAULT_SIDEBAR_WIDTH,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_STEP,
  SIDEBAR_WIDTH_STORAGE_KEY,
} from "./hooks/useSidebarWidth.ts";
import { useSyncStatus } from "./hooks/useSyncStatus.ts";
import { AppLayout } from "./index.tsx";

type AuthValue = ReturnType<typeof useAuth>;
type UserValue = ReturnType<typeof useUser>;

const AVATAR_URL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#6863f4"/></svg>',
)}`;

const mockAuth = (signOut = fn(() => Promise.resolve())) => {
  mocked(useAuth).mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    userId: "user",
    signOut,
  } as unknown as AuthValue);
};

const mockUser = ({ firstName, email }: { firstName: string; email: string }) => {
  mocked(useUser).mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    user: {
      firstName,
      imageUrl: AVATAR_URL,
      primaryEmailAddress: { emailAddress: email },
    },
  } as unknown as UserValue);
};

const team = { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" };

const mockSyncStatus = (status: Partial<ReturnType<typeof useSyncStatus>>) => {
  mocked(fetchWorkspaces).mockResolvedValue([team]);
  mocked(useSyncStatus).mockReturnValue({
    state: "synced",
    unsentCount: 0,
    failedTitle: null,
    isReadOnly: false,
    retry: fn(),
    discard: fn(),
    ...status,
  });
};

const meta = preview.meta({
  component: AppLayout,
  args: { userId: "user" },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    localStorage.removeItem(SIDEBAR_WIDTH_STORAGE_KEY);
    mocked(fetchWorkspaces).mockResolvedValue([]);
    mocked(fetchInvitations).mockResolvedValue([]);
    // 前のストーリーで差し替えた戻り値を残さない
    mocked(useSyncStatus).mockReset();
    mocked(countOutboxes).mockResolvedValue(0);
    mocked(clearOutboxes).mockClear();
    mockAuth();
    mockUser({ firstName: "たすおり", email: "user@example.com" });
  },
});

export const Default = meta.story({
  name: "ロゴ、チームの切り替え、アカウント設定へのリンク、ログイン中のユーザーのアイコンと名前、ログアウトボタンを表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("banner")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Tasuori" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "チームを選択" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "アカウント設定" })).toBeVisible();
    await expect(canvas.getByRole("presentation")).toHaveAttribute("src", AVATAR_URL);
    await expect(canvas.getByText("たすおり")).toBeVisible();
    await expect(canvas.getByText("user@example.com")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "ログアウト" })).toBeVisible();
    await expect(canvas.getByRole("main")).toBeInTheDocument();
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("link", { name: /届いた招待/ })).not.toBeInTheDocument();
  },
});

export const Invitations = meta.story({
  name: "招待が届いていれば、非表示にしたものを除いた件数を出す",
  beforeEach: () => {
    mocked(fetchInvitations).mockResolvedValue([
      createReceivedInvitation(1),
      createReceivedInvitation(2),
      createReceivedInvitation(3, { dismissed: true }),
    ]);
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "届いた招待（2 件）" })).toHaveAttribute(
      "href",
      "/invitations",
    );
  },
});

export const DismissedInvitations = meta.story({
  name: "非表示にした招待だけなら、件数を出さずにリンクを残す",
  beforeEach: () => {
    mocked(fetchInvitations).mockResolvedValue([createReceivedInvitation(1, { dismissed: true })]);
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "届いた招待" })).toBeVisible();
  },
});

export const RefreshInvitations = meta.story({
  name: "チームの切り替えを開くと、届いた招待を取り直す",
  play: async ({ canvas, userEvent }) => {
    const switcher = await canvas.findByRole("button", { name: "チームを選択" });
    await waitFor(() => expect(fetchInvitations).toHaveBeenCalled());
    await expect(canvas.queryByRole("link", { name: /届いた招待/ })).not.toBeInTheDocument();

    mocked(fetchInvitations).mockResolvedValue([createReceivedInvitation(1)]);
    await userEvent.click(switcher);
    // メニューを開いている間、外側は支援技術から隠れる
    await expect(
      await canvas.findByRole("link", { name: "届いた招待（1 件）", hidden: true }),
    ).toBeVisible();
  },
});

export const LongNicknameAndEmail = meta.story({
  name: "ユーザー名とメールアドレスが長くても、ログアウトボタンがはみ出さない",
  beforeEach: () => {
    mockUser({
      firstName: "たすおりのとても長いニックネームの例です",
      email: "a-very-long-email-address-for-testing@example.com",
    });
  },
  play: async ({ canvas }) => {
    const button = await canvas.findByRole("button", { name: "ログアウト" });
    const sidebar = canvas.getByRole("banner");
    await expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(
      sidebar.getBoundingClientRect().right,
    );
  },
});

export const SigningOut = meta.story({
  name: "ログアウト中は、処理中と表示する",
  beforeEach: () => {
    mockAuth(fn(() => new Promise(() => {})));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "ログアウト" }));
    await expect(await canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const ConfirmUnsentLogout = meta.story({
  name: "未送信の変更があれば、件数を示して確かめてからログアウトし、端末に残った変更を消す",
  beforeEach: () => {
    mocked(countOutboxes).mockResolvedValue(2);
  },
  play: async ({ canvas, userEvent }) => {
    const signOut = mocked(useAuth)().signOut;
    await userEvent.click(await canvas.findByRole("button", { name: "ログアウト" }));
    const dialog = await screen.findByRole("alertdialog", { name: "ログアウトしますか？" });
    await expect(dialog).toHaveTextContent(
      "まだサーバーに保存されていない変更が 2 件あります。ログアウトすると、これらの変更は破棄されます。",
    );
    await userEvent.click(screen.getByRole("button", { name: "キャンセル" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await expect(signOut).not.toHaveBeenCalled();

    await userEvent.click(canvas.getByRole("button", { name: "ログアウト" }));
    await userEvent.click(await screen.findByRole("button", { name: "ログアウトする" }));
    await expect(signOut).toHaveBeenCalledExactlyOnceWith({ redirectUrl: "/login" });
    await waitFor(() => expect(clearOutboxes).toHaveBeenCalledExactlyOnceWith("user"));
  },
});

export const SignOutError = meta.story({
  name: "ログアウトできなければ、エラーを表示する",
  beforeEach: () => {
    mockAuth(fn(() => Promise.reject(new Error("sign out failed"))));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "ログアウト" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "ログアウトできませんでした。時間をおいて再度お試しください。",
    );
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
  },
});

export const Synced = meta.story({
  name: "チームの中では、同期の状態を出す",
  beforeEach: () => {
    mockSyncStatus({});
  },
  play: async ({ canvas }) => {
    const status = await canvas.findByRole("region", { name: "同期の状態" });
    await expect(status).toHaveTextContent(/^同期済み$/);
  },
});

export const Syncing = meta.story({
  name: "取得や送信の途中は、同期中と出す",
  beforeEach: () => {
    mockSyncStatus({ state: "syncing", unsentCount: 1 });
  },
  play: async ({ canvas }) => {
    const status = await canvas.findByRole("region", { name: "同期の状態" });
    await expect(status).toHaveTextContent(/^同期中$/);
  },
});

export const Offline = meta.story({
  name: "オフラインでは、未送信の変更の件数も出す",
  beforeEach: () => {
    mockSyncStatus({ state: "offline", unsentCount: 2 });
  },
  play: async ({ canvas }) => {
    const status = await canvas.findByRole("region", { name: "同期の状態" });
    await expect(status).toHaveTextContent(/^オフライン（未送信 2 件）$/);
  },
});

export const ReadOnly = meta.story({
  name: "このタブで編集できない間は、その理由を出す",
  beforeEach: () => {
    mockSyncStatus({ state: "offline", isReadOnly: true });
  },
  play: async ({ canvas }) => {
    const status = await canvas.findByRole("region", { name: "同期の状態" });
    await expect(status).toHaveTextContent(
      "オフラインこのチームを別のタブでも開いているため、このタブでは通信が戻るまで編集できません。",
    );
  },
});

export const SaveFailed = meta.story({
  name: "保存失敗では、送れずにいる変更を示し、もう一度試すか、確認してから破棄できる",
  beforeEach: () => {
    mockSyncStatus({ state: "failed", unsentCount: 2, failedTitle: "ログイン機能の実装" });
  },
  play: async ({ canvas, userEvent }) => {
    const status = await canvas.findByRole("region", { name: "同期の状態" });
    await expect(status).toHaveTextContent(
      "保存失敗「ログイン機能の実装」への変更を、サーバーのエラーで保存できずにいます。",
    );
    const { retry, discard } = mocked(useSyncStatus).mock.results[0].value as ReturnType<
      typeof useSyncStatus
    >;
    await userEvent.click(canvas.getByRole("button", { name: "もう一度試す" }));
    await expect(retry).toHaveBeenCalledOnce();

    await userEvent.click(canvas.getByRole("button", { name: "この変更を破棄" }));
    await screen.findByRole("alertdialog", {
      name: "「ログイン機能の実装」への変更を破棄しますか？",
    });
    await expect(discard).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "破棄する" }));
    await expect(discard).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  },
});

export const ResizeSidebar = meta.story({
  name: "ドラッグ・キーボードでサイドバーの幅を調整でき、ダブルクリックで初期幅に戻す",
  play: async ({ canvas, userEvent }) => {
    const separator = await canvas.findByRole("separator", { name: "サイドバーの幅を調整" });
    const sidebar = canvas.getByRole("banner");
    const rect = separator.getBoundingClientRect();
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + 100;

    await expect(sidebar.getBoundingClientRect().width).toBe(DEFAULT_SIDEBAR_WIDTH);
    await expect(separator).toHaveAttribute("aria-valuenow", String(DEFAULT_SIDEBAR_WIDTH));

    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: separator, coords: { x: startX, y: startY } },
      { coords: { x: startX + 80, y: startY } },
      { keys: "[/MouseLeft]" },
    ]);
    await expect(sidebar.getBoundingClientRect().width).toBe(DEFAULT_SIDEBAR_WIDTH + 80);
    await expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe(
      String(DEFAULT_SIDEBAR_WIDTH + 80),
    );

    separator.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(sidebar.getBoundingClientRect().width).toBe(
      DEFAULT_SIDEBAR_WIDTH + 80 - SIDEBAR_WIDTH_STEP,
    );

    await userEvent.keyboard("{Home}");
    await expect(sidebar.getBoundingClientRect().width).toBe(MIN_SIDEBAR_WIDTH);
    await expect(
      canvas.getByRole("img", { name: "Tasuori" }).getBoundingClientRect().right,
    ).toBeLessThanOrEqual(sidebar.getBoundingClientRect().right);
    await expect(
      canvas.getByRole("button", { name: "ログアウト" }).getBoundingClientRect().right,
    ).toBeLessThanOrEqual(sidebar.getBoundingClientRect().right);

    await userEvent.keyboard("{End}");
    await expect(sidebar.getBoundingClientRect().width).toBe(MAX_SIDEBAR_WIDTH);

    await userEvent.dblClick(separator);
    await expect(sidebar.getBoundingClientRect().width).toBe(DEFAULT_SIDEBAR_WIDTH);
    await expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe(
      String(DEFAULT_SIDEBAR_WIDTH),
    );
  },
});
