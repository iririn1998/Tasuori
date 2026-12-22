import { useUser } from "@clerk/react";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { AccountSetupPage } from "./index.tsx";

type UserValue = ReturnType<typeof useUser>;

const mockUser = (update = fn(() => Promise.resolve())) => {
  mocked(useUser).mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    user: { firstName: null, update },
  } as unknown as UserValue);
};

const submitNickname = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  nickname: string,
) => {
  await userEvent.type(await canvas.findByLabelText("ユーザー名"), nickname);
  await userEvent.click(canvas.getByRole("button", { name: "設定する" }));
};

const meta = preview.meta({
  component: AccountSetupPage,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mockUser();
  },
});

export const Default = meta.story();

export const Submitted = meta.story({
  play: async (context) => {
    await submitNickname(context, " たす おり ");
    const { user } = mocked(useUser)();
    await waitFor(() =>
      expect(user?.update).toHaveBeenCalledExactlyOnceWith({ firstName: "たす おり" }),
    );
    await expect(context.canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
});

export const Pending = meta.story({
  beforeEach: () => {
    mockUser(fn(() => new Promise<void>(() => {})));
  },
  play: async (context) => {
    await submitNickname(context, "たすおり");
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const WithError = meta.story({
  beforeEach: () => {
    mockUser(fn(() => Promise.reject(new Error("network"))));
  },
  play: async (context) => {
    await submitNickname(context, "たすおり");
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "ユーザー名を設定できませんでした。時間をおいて再度お試しください。",
    );
  },
});

export const ValidationError = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "設定する" }));
    await expect(canvas.getByText("ユーザー名を入力してください。")).toBeVisible();
    const { user } = mocked(useUser)();
    await expect(user?.update).not.toHaveBeenCalled();
  },
});
