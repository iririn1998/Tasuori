import { useAuth, useUser } from "@clerk/react";
import { expect, fn, mocked } from "storybook/test";
import { fetchWorkspaces } from "@/api/workspaces.ts";
import preview from "../../../.storybook/preview.tsx";
import {
  DEFAULT_SIDEBAR_WIDTH,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_STEP,
  SIDEBAR_WIDTH_STORAGE_KEY,
} from "./hooks/useSidebarWidth.ts";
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

const meta = preview.meta({
  component: AppLayout,
  args: { userId: "user" },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    localStorage.removeItem(SIDEBAR_WIDTH_STORAGE_KEY);
    mocked(fetchWorkspaces).mockResolvedValue([]);
    mockAuth();
    mockUser({ firstName: "たすおり", email: "user@example.com" });
  },
});

export const Default = meta.story({
  name: "ロゴ、チームの切り替え、設定へのリンク、ログイン中のユーザーのアイコンと名前、ログアウトボタンを表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("banner")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Tasuori" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "チームを選択" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "設定" })).toBeVisible();
    await expect(canvas.getByRole("presentation")).toHaveAttribute("src", AVATAR_URL);
    await expect(canvas.getByText("たすおり")).toBeVisible();
    await expect(canvas.getByText("user@example.com")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "ログアウト" })).toBeVisible();
    await expect(canvas.getByRole("main")).toBeInTheDocument();
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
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
