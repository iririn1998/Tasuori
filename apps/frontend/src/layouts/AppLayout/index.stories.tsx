import { useAuth, useUser } from "@clerk/react";
import { expect, fn, mocked } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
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

const mockUser = ({ firstName, email }: { firstName: string | null; email: string | null }) => {
  mocked(useUser).mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    user: {
      firstName,
      imageUrl: AVATAR_URL,
      primaryEmailAddress: email ? { emailAddress: email } : null,
    },
  } as unknown as UserValue);
};

const meta = preview.meta({
  component: AppLayout,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mockAuth();
    mockUser({ firstName: "たすおり", email: "user@example.com" });
  },
});

export const Default = meta.story({
  name: "ロゴ、ログイン中のユーザーのアイコンと名前、ログアウトボタンを表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("banner")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Tasuori" })).toBeVisible();
    await expect(canvas.getByRole("presentation")).toHaveAttribute("src", AVATAR_URL);
    await expect(canvas.getByText("たすおり")).toBeVisible();
    await expect(canvas.getByText("user@example.com")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "ログアウト" })).toBeVisible();
    await expect(canvas.getByRole("main")).toBeInTheDocument();
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
  },
});

export const WithoutNickname = meta.story({
  name: "ユーザー名が未設定なら、メールアドレスだけを表示する",
  beforeEach: () => {
    mockUser({ firstName: null, email: "user@example.com" });
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("user@example.com")).toBeVisible();
    await expect(canvas.queryByText("たすおり")).not.toBeInTheDocument();
  },
});

export const WithoutUser = meta.story({
  name: "ユーザー情報がなければ、アイコンと名前を出さずにログアウトボタンだけを表示する",
  beforeEach: () => {
    mocked(useUser).mockReturnValue({ isLoaded: true, isSignedIn: false, user: null });
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "ログアウト" })).toBeVisible();
    await expect(canvas.queryByRole("presentation")).not.toBeInTheDocument();
  },
});

export const AccountSettingsLink = meta.story({
  name: "ユーザーのアイコンと名前から、ユーザー情報の変更画面へ移動できる",
  play: async ({ canvas }) => {
    const link = await canvas.findByRole("link", { name: /たすおり/ });
    await expect(link).toHaveAttribute("href", "/account-settings");
    await expect(link).toHaveAccessibleDescription("ユーザー情報の変更");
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
