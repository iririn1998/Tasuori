import { useUser } from "@clerk/react";
import { expect, mocked } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { HomePage } from "./index.tsx";

type UserValue = ReturnType<typeof useUser>;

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
    mockUser("user@example.com");
  },
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "ホーム" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "ホーム" })).toBeVisible();
    await expect(canvas.getByText("user@example.com でログイン中です。")).toBeVisible();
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
