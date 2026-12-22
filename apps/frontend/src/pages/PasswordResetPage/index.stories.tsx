import { useSignIn } from "@clerk/react";
import { ClerkAPIResponseError } from "@clerk/react/errors";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked, spyOn, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { PasswordResetPage } from "./index.tsx";

type SignInValue = ReturnType<typeof useSignIn>;

type SignInResult = Promise<{ error: ClerkAPIResponseError | null }>;

type PlayContext = Pick<StoryContext, "canvas" | "userEvent">;

const ok = (): SignInResult => Promise.resolve({ error: null });

const apiError = (code: string): SignInResult => {
  const error = new ClerkAPIResponseError("error", {
    data: [{ code, message: code }],
    status: 422,
  });
  return Promise.resolve({ error });
};

const okWithStatus = (status: string) => (): SignInResult => {
  Object.assign(mocked(useSignIn)().signIn, { status });
  return ok();
};

const mockSignIn = ({
  resetPasswordEmailCode,
  ...signIn
}: Record<string, unknown> & { resetPasswordEmailCode?: Record<string, unknown> } = {}) => {
  mocked(useSignIn).mockReturnValue({
    signIn: {
      status: "needs_first_factor",
      identifier: "user@example.com",
      create: fn(ok),
      finalize: fn(ok),
      reset: fn(ok),
      resetPasswordEmailCode: {
        sendCode: fn(ok),
        verifyCode: fn(okWithStatus("needs_new_password")),
        submitPassword: fn(okWithStatus("complete")),
        ...resetPasswordEmailCode,
      },
      ...signIn,
    },
    errors: { fields: { identifier: null, password: null, code: null }, raw: null, global: null },
    fetchStatus: "idle",
  } as unknown as SignInValue);
};

const submitEmail = async ({ canvas, userEvent }: PlayContext) => {
  await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user@example.com");
  await userEvent.click(canvas.getByRole("button", { name: "確認コードを送信する" }));
};

const submitCode = async (context: PlayContext) => {
  await submitEmail(context);
  await context.userEvent.type(
    await context.canvas.findByRole("textbox", { name: "1 桁目" }),
    "123456",
  );
};

const submitNewPassword = async (context: PlayContext) => {
  await submitCode(context);
  await context.userEvent.type(
    await context.canvas.findByLabelText("新しいパスワード"),
    "password123",
  );
  await context.userEvent.click(context.canvas.getByRole("button", { name: "設定する" }));
};

const meta = preview.meta({
  component: PasswordResetPage,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mockSignIn();
  },
});

export const Default = meta.story();

export const Pending = meta.story({
  beforeEach: () => {
    mockSignIn({ create: fn(() => new Promise(() => {})) });
  },
  play: async (context) => {
    await submitEmail(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const WithError = meta.story({
  beforeEach: () => {
    mockSignIn({ create: fn(() => apiError("form_identifier_not_found")) });
  },
  play: async (context) => {
    await submitEmail(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "確認コードを送信できませんでした。メールアドレスを確認してください。",
    );
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.resetPasswordEmailCode.sendCode).not.toHaveBeenCalled();
  },
});

export const SendCodeError = meta.story({
  beforeEach: () => {
    mockSignIn({ resetPasswordEmailCode: { sendCode: fn(() => apiError("unknown_code")) } });
  },
  play: async (context) => {
    await submitEmail(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "パスワードを再設定できませんでした。時間をおいて再度お試しください。",
    );
    await expect(context.canvas.getByLabelText("メールアドレス")).toBeVisible();
  },
});

export const ValidationError = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user");
    await userEvent.click(canvas.getByRole("button", { name: "確認コードを送信する" }));
    await expect(canvas.getByText("メールアドレスの形式で入力してください。")).toBeVisible();
  },
});

export const VerificationCode = meta.story({
  play: async (context) => {
    await submitEmail(context);
    await expect(
      await context.canvas.findByRole("heading", { name: "確認コードの入力" }),
    ).toBeVisible();
    const firstDigit = context.canvas.getByRole("textbox", { name: "1 桁目" });
    await expect(firstDigit).toHaveFocus();
    await expect(firstDigit).toHaveAccessibleDescription(
      /user@example\.com に確認コードを送信しました/,
    );
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.create).toHaveBeenCalledExactlyOnceWith({ identifier: "user@example.com" });
    await expect(signIn.resetPasswordEmailCode.sendCode).toHaveBeenCalledOnce();
  },
});

export const VerificationCodeError = meta.story({
  beforeEach: () => {
    mockSignIn({
      resetPasswordEmailCode: { verifyCode: fn(() => apiError("form_code_incorrect")) },
    });
  },
  play: async (context) => {
    await submitCode(context);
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
    mockSignIn({ resetPasswordEmailCode: { verifyCode: fn(ok) } });
  },
  play: async (context) => {
    await submitCode(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "パスワードを再設定できませんでした。時間をおいて再度お試しください。",
    );
    await expect(console.error).toHaveBeenCalledWith(
      new Error("未対応のログイン状態です: needs_first_factor"),
    );
  },
});

export const VerificationCodeResent = meta.story({
  play: async (context) => {
    await submitEmail(context);
    await context.userEvent.click(
      await context.canvas.findByRole("button", { name: "コードを再送する" }),
    );
    await expect(await context.canvas.findByRole("status")).toHaveTextContent(
      "確認コードを再送しました。",
    );
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.resetPasswordEmailCode.sendCode).toHaveBeenCalledTimes(2);
  },
});

export const VerificationCodeResendError = meta.story({
  beforeEach: () => {
    mockSignIn({
      resetPasswordEmailCode: {
        sendCode: fn(() => apiError("unknown_code")).mockImplementationOnce(ok),
      },
    });
  },
  play: async (context) => {
    await submitEmail(context);
    await context.userEvent.click(
      await context.canvas.findByRole("button", { name: "コードを再送する" }),
    );
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "確認コードを再送できませんでした。時間をおいて再度お試しください。",
    );
  },
});

export const VerificationCodeRestart = meta.story({
  play: async (context) => {
    await submitEmail(context);
    await context.userEvent.click(
      await context.canvas.findByRole("button", { name: "最初からやり直す" }),
    );
    await expect(await context.canvas.findByLabelText("メールアドレス")).toHaveValue("");
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.reset).toHaveBeenCalledOnce();
  },
});

export const NewPassword = meta.story({
  play: async (context) => {
    await submitCode(context);
    await expect(
      await context.canvas.findByRole("heading", { name: "新しいパスワードの設定" }),
    ).toBeVisible();
    await expect(context.canvas.getByLabelText("新しいパスワード")).toHaveFocus();
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.resetPasswordEmailCode.verifyCode).toHaveBeenCalledExactlyOnceWith({
      code: "123456",
    });
  },
});

export const NewPasswordComplete = meta.story({
  play: async (context) => {
    await submitNewPassword(context);
    const { signIn } = mocked(useSignIn)();
    await waitFor(() => expect(signIn.finalize).toHaveBeenCalledOnce());
    await expect(signIn.resetPasswordEmailCode.submitPassword).toHaveBeenCalledExactlyOnceWith({
      password: "password123",
      signOutOfOtherSessions: true,
    });
  },
});

export const NewPasswordPending = meta.story({
  beforeEach: () => {
    mockSignIn({
      resetPasswordEmailCode: { submitPassword: fn(() => new Promise(() => {})) },
    });
  },
  play: async (context) => {
    await submitNewPassword(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const NewPasswordError = meta.story({
  beforeEach: () => {
    mockSignIn({
      resetPasswordEmailCode: { submitPassword: fn(() => apiError("form_password_pwned")) },
    });
  },
  play: async (context) => {
    await submitNewPassword(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "このパスワードは過去に漏洩したことが確認されています。別のパスワードにしてください。",
    );
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.finalize).not.toHaveBeenCalled();
  },
});

export const NewPasswordSignInError = meta.story({
  beforeEach: () => {
    mockSignIn({ finalize: fn(() => apiError("unknown_code")) });
  },
  play: async (context) => {
    await submitNewPassword(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "パスワードを再設定しましたが、ログインできませんでした。ログイン画面からログインしてください。",
    );
  },
});

export const NewPasswordValidationError = meta.story({
  play: async (context) => {
    await submitCode(context);
    await context.userEvent.type(
      await context.canvas.findByLabelText("新しいパスワード"),
      "1234567",
    );
    await context.userEvent.click(context.canvas.getByRole("button", { name: "設定する" }));
    await expect(
      context.canvas.getByText("パスワードは 8 文字以上で入力してください。"),
    ).toBeVisible();
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.resetPasswordEmailCode.submitPassword).not.toHaveBeenCalled();
  },
});
