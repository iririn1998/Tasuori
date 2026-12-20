import { useAuth, useUser } from "@clerk/react";
import { expect, fn, mocked, waitFor } from "storybook/test";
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
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("banner")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Tasuori" })).toBeVisible();
    await expect(canvas.getByText("たすおり")).toBeVisible();
    await expect(canvas.getByText("user@example.com")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "ログアウト" })).toBeVisible();
    await expect(canvas.getByRole("main")).toBeInTheDocument();
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
  },
});

export const WithoutNickname = meta.story({
  beforeEach: () => {
    mockUser({ firstName: null, email: "user@example.com" });
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("user@example.com")).toBeVisible();
    await expect(canvas.queryByText("たすおり")).not.toBeInTheDocument();
  },
});

export const LongNicknameAndEmail = meta.story({
  beforeEach: () => {
    mockUser({
      firstName: "たすおりのとても長いニックネームの例です",
      email: "a-very-long-email-address-for-testing@example.com",
    });
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText("a-very-long-email-address-for-testing@example.com"),
    ).toBeVisible();
    await expect(canvas.getByRole("button", { name: "ログアウト" })).toBeVisible();
  },
});

export const SignOut = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "ログアウト" }));
    const { signOut } = mocked(useAuth)();
    await waitFor(() => expect(signOut).toHaveBeenCalledWith({ redirectUrl: "/login" }));
    await expect(signOut).toHaveBeenCalledOnce();
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
  },
});

export const SigningOut = meta.story({
  beforeEach: () => {
    mockAuth(fn(() => new Promise(() => {})));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "ログアウト" }));
    await expect(await canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const SignOutError = meta.story({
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
