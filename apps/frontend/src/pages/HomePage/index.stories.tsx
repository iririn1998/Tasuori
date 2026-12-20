import { useAuth, useUser } from "@clerk/react";
import { expect, fn, mocked, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { HomePage } from "./index.tsx";

type AuthValue = ReturnType<typeof useAuth>;
type UserValue = ReturnType<typeof useUser>;

const mockAuth = (signOut = fn(() => Promise.resolve())) => {
  mocked(useAuth).mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    signOut,
  } as unknown as AuthValue);
};

const mockUser = (email: string | null) => {
  mocked(useUser).mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    user: { primaryEmailAddress: email ? { emailAddress: email } : null },
  } as unknown as UserValue);
};

const meta = preview.meta({
  component: HomePage,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mockAuth();
    mockUser("user@example.com");
  },
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "ホーム" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "ホーム" })).toBeVisible();
    await expect(canvas.getByText("user@example.com でログイン中です。")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "ログアウト" })).toBeVisible();
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
  },
});

export const WithoutEmail = meta.story({
  beforeEach: () => {
    mockUser(null);
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "ホーム" })).toBeVisible();
    await expect(canvas.getByText("ログイン中です。")).toBeVisible();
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
