import { useSignIn } from "@clerk/react";
import { ClerkAPIResponseError } from "@clerk/react/errors";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked, spyOn, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { LoginPage } from "./index.tsx";

type SignInValue = ReturnType<typeof useSignIn>;

type SignInResult = Promise<{ error: ClerkAPIResponseError | null }>;

const ok = (): SignInResult => Promise.resolve({ error: null });

const apiError = (code: string): SignInResult => {
  const error = new ClerkAPIResponseError("error", {
    data: [{ code, message: code }],
    status: 422,
  });
  return Promise.resolve({ error });
};

const mockSignIn = (signIn: Record<string, unknown>) => {
  mocked(useSignIn).mockReturnValue({
    signIn: {
      status: "needs_identifier",
      supportedSecondFactors: [],
      password: fn(ok),
      finalize: fn(ok),
      ...signIn,
    },
    errors: { fields: { identifier: null, password: null, code: null }, raw: null, global: null },
    fetchStatus: "idle",
  } as unknown as SignInValue);
};

const fillCredentials = async ({
  canvas,
  userEvent,
}: Pick<StoryContext, "canvas" | "userEvent">) => {
  await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user@example.com");
  await userEvent.type(canvas.getByLabelText("パスワード"), "password123");
  await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));
};

const meta = preview.meta({
  component: LoginPage,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mockSignIn({});
  },
});

export const Default = meta.story();

export const Pending = meta.story({
  beforeEach: () => {
    mockSignIn({ password: fn(() => new Promise(() => {})) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const WithError = meta.story({
  beforeEach: () => {
    mockSignIn({ password: fn(() => apiError("form_password_incorrect")) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "メールアドレスまたはパスワードが正しくありません。",
    );
  },
});

export const UnsupportedStatus = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    mockSignIn({ status: "needs_second_factor" });
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "ログインできませんでした。時間をおいて再度お試しください。",
    );
    await expect(console.error).toHaveBeenCalledWith(
      new Error("未対応のログイン状態です: needs_second_factor"),
    );
  },
});

export const ValidationError = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user");
    await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));
    await expect(canvas.getByText("メールアドレスの形式で入力してください。")).toBeVisible();
    await expect(canvas.getByText("パスワードを入力してください。")).toBeVisible();
  },
});

const needsVerification = (mfa: Record<string, unknown>) => {
  mockSignIn({
    status: "needs_client_trust",
    supportedSecondFactors: [{ strategy: "email_code" }],
    identifier: "user@example.com",
    reset: fn(ok),
    mfa: { sendEmailCode: fn(ok), verifyEmailCode: fn(ok), ...mfa },
  });
};

export const VerificationCode = meta.story({
  beforeEach: () => {
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(
      await context.canvas.findByRole("heading", { name: "確認コードの入力" }),
    ).toBeVisible();
    await expect(context.canvas.getByLabelText("確認コード")).toHaveAccessibleDescription(
      /user@example\.com に確認コードを送信しました/,
    );
  },
});

export const VerificationCodeNormalized = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.type(await context.canvas.findByLabelText("確認コード"), "123-456");
    await context.userEvent.click(context.canvas.getByRole("button", { name: "確認する" }));
    const { signIn } = mocked(useSignIn)();
    await waitFor(() =>
      expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledWith({ code: "123456" }),
    );
  },
});

export const VerificationCodeVerifying = meta.story({
  beforeEach: () => {
    needsVerification({ verifyEmailCode: fn(() => new Promise(() => {})) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.type(await context.canvas.findByLabelText("確認コード"), "123456");
    await context.userEvent.click(context.canvas.getByRole("button", { name: "確認する" }));
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(context.canvas.getByRole("button", { name: "コードを再送する" })).toBeDisabled();
    await expect(context.canvas.getByRole("button", { name: "最初からやり直す" })).toBeDisabled();
  },
});

export const VerificationCodeError = meta.story({
  beforeEach: () => {
    needsVerification({ verifyEmailCode: fn(() => apiError("form_code_incorrect")) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.type(await context.canvas.findByLabelText("確認コード"), "123456");
    await context.userEvent.click(context.canvas.getByRole("button", { name: "確認する" }));
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "確認コードが正しくありません。",
    );
  },
});

export const VerificationCodeUnsupportedStatus = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.type(await context.canvas.findByLabelText("確認コード"), "123456");
    await context.userEvent.click(context.canvas.getByRole("button", { name: "確認する" }));
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "ログインできませんでした。時間をおいて再度お試しください。",
    );
    await expect(console.error).toHaveBeenCalledWith(
      new Error("未対応のログイン状態です: needs_client_trust"),
    );
  },
});

export const VerificationCodeResent = meta.story({
  beforeEach: () => {
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.click(
      await context.canvas.findByRole("button", { name: "コードを再送する" }),
    );
    await expect(await context.canvas.findByRole("status")).toHaveTextContent(
      "確認コードを再送しました。",
    );
  },
});

export const VerificationCodeResendError = meta.story({
  beforeEach: () => {
    needsVerification({
      sendEmailCode: fn(() => apiError("unknown_code")).mockImplementationOnce(ok),
    });
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.click(
      await context.canvas.findByRole("button", { name: "コードを再送する" }),
    );
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "確認コードを再送できませんでした。時間をおいて再度お試しください。",
    );
  },
});
