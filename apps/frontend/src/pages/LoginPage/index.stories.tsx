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

const complete = (): SignInResult => {
  Object.assign(mocked(useSignIn)().signIn, { status: "complete" });
  return ok();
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

const typeCode = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  code: string,
) => {
  await userEvent.type(await canvas.findByRole("textbox", { name: "1 桁目" }), code);
};

const meta = preview.meta({
  component: LoginPage,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mockSignIn({});
  },
});

export const Default = meta.story();

export const SignInComplete = meta.story({
  beforeEach: () => {
    mockSignIn({ password: fn(complete) });
  },
  play: async (context) => {
    await fillCredentials(context);
    const { signIn } = mocked(useSignIn)();
    await waitFor(() => expect(signIn.finalize).toHaveBeenCalledOnce());
    await expect(signIn.password).toHaveBeenCalledExactlyOnceWith({
      emailAddress: "user@example.com",
      password: "password123",
    });
  },
});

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
    await expect(context.canvas.getByRole("group", { name: "確認コード" })).toBeVisible();
    const firstDigit = context.canvas.getByRole("textbox", { name: "1 桁目" });
    await expect(firstDigit).toHaveFocus();
    await expect(firstDigit).toHaveAccessibleDescription(
      /user@example\.com に確認コードを送信しました/,
    );
  },
});

export const VerificationCodeComplete = meta.story({
  beforeEach: () => {
    needsVerification({ verifyEmailCode: fn(complete) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await typeCode(context, "123456");
    const { signIn } = mocked(useSignIn)();
    await waitFor(() => expect(signIn.finalize).toHaveBeenCalledOnce());
    await expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({ code: "123456" });
  },
});

export const VerificationCodeAutoSubmit = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await typeCode(context, "123456");
    const { signIn } = mocked(useSignIn)();
    await waitFor(() =>
      expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({ code: "123456" }),
    );
  },
});

export const VerificationCodePasted = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.click(await context.canvas.findByRole("textbox", { name: "1 桁目" }));
    await context.userEvent.paste("１２３-４５６");
    const { signIn } = mocked(useSignIn)();
    await waitFor(() =>
      expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({ code: "123456" }),
    );
  },
});

export const VerificationCodeIncomplete = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await typeCode(context, "123");
    await context.userEvent.click(context.canvas.getByRole("button", { name: "確認する" }));
    await expect(
      context.canvas.getByText("確認コードは 6 桁の数字で入力してください。"),
    ).toBeVisible();
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.mfa.verifyEmailCode).not.toHaveBeenCalled();
    await context.userEvent.type(context.canvas.getByRole("textbox", { name: "4 桁目" }), "456");
    await expect(
      context.canvas.queryByText("確認コードは 6 桁の数字で入力してください。"),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({ code: "123456" }),
    );
  },
});

export const VerificationCodeVerifying = meta.story({
  beforeEach: () => {
    needsVerification({ verifyEmailCode: fn(() => new Promise(() => {})) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await typeCode(context, "123456");
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(context.canvas.getByRole("button", { name: "コードを再送する" })).toBeDisabled();
    await expect(context.canvas.getByRole("button", { name: "最初からやり直す" })).toBeDisabled();
    await context.userEvent.keyboard("{Backspace}7");
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledOnce();
  },
});

export const VerificationCodeError = meta.story({
  beforeEach: () => {
    needsVerification({ verifyEmailCode: fn(() => apiError("form_code_incorrect")) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await typeCode(context, "123456");
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "確認コードが正しくありません。",
    );
    const digits = context.canvas.getAllByRole<HTMLInputElement>("textbox");
    await expect(digits.map((input) => input.value).join("")).toBe("");
    await expect(context.canvas.getByRole("textbox", { name: "1 桁目" })).toHaveFocus();
  },
});

export const VerificationCodeUnsupportedStatus = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await typeCode(context, "123456");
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
