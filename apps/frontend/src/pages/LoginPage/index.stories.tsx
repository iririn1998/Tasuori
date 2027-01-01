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

export const Default = meta.story({
  name: "新規登録とパスワードの再設定へのリンクを表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "新規登録" })).toHaveAttribute(
      "href",
      "/signup",
    );
    await expect(canvas.getByRole("link", { name: "パスワードをお忘れの場合" })).toHaveAttribute(
      "href",
      "/password-reset",
    );
  },
});

export const Pending = meta.story({
  name: "ログイン中は、処理中と表示する",
  beforeEach: () => {
    mockSignIn({ password: fn(() => new Promise(() => {})) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const WithError = meta.story({
  name: "ログインに失敗したら、エラーを表示する",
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

export const ValidationError = meta.story({
  name: "入力に誤りがあれば、項目ごとにエラーを表示する",
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user");
    await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));
    await expect(canvas.getByText("メールアドレスの形式で入力してください。")).toBeVisible();
    await expect(canvas.getByText("パスワードを入力してください。")).toBeVisible();
  },
});

const needsVerification = (
  mfa: Record<string, unknown>,
  identifier: string | null = "user@example.com",
) => {
  mockSignIn({
    status: "needs_client_trust",
    supportedSecondFactors: [{ strategy: "email_code" }],
    identifier,
    reset: fn(ok),
    mfa: { sendEmailCode: fn(ok), verifyEmailCode: fn(ok), ...mfa },
  });
};

export const VerificationCode = meta.story({
  name: "確認コードの入力に進んだら、送信先を表示して入力欄にフォーカスする",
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
      "新しい端末からのログインのため、user@example.com に確認コードを送信しました。メールに記載された 6 桁のコードを入力してください。入力すると自動で確認します。",
    );
  },
});

export const VerificationCodeWithoutEmail = meta.story({
  name: "送信先のメールアドレスがわからなければ、「登録済みのメールアドレス」と表示する",
  beforeEach: () => {
    needsVerification({}, null);
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(
      await context.canvas.findByText(/登録済みのメールアドレス に確認コードを送信しました。/),
    ).toBeVisible();
  },
});

export const VerificationCodeIncomplete = meta.story({
  name: "確認コードが足りないまま送信したらエラーを表示し、入力し終えたらエラーを消して自動で確認する",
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
  name: "確認コードを入力し終えると自動で確認し、確認中は他の操作をできないようにする",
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
  name: "確認コードが違ったら、エラーを表示し、入力欄を空にして先頭にフォーカスする",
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

export const VerificationCodeResent = meta.story({
  name: "確認コードを再送したら、再送したことを表示する",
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

export const VerificationCodeResending = meta.story({
  name: "確認コードの再送中は、再送とやり直しをできないようにする",
  beforeEach: () => {
    needsVerification({
      sendEmailCode: fn(() => new Promise(() => {})).mockImplementationOnce(ok),
    });
  },
  play: async (context) => {
    await fillCredentials(context);
    const resend = await context.canvas.findByRole("button", { name: "コードを再送する" });
    await context.userEvent.click(resend);
    await waitFor(() => expect(resend).toHaveAttribute("aria-disabled", "true"));
    await expect(context.canvas.getByRole("button", { name: "最初からやり直す" })).toBeDisabled();
  },
});

export const VerificationCodeRestart = meta.story({
  name: "確認コードの入力を最初からやり直すと、空のログイン画面に戻る",
  beforeEach: () => {
    needsVerification({});
  },
  play: async (context) => {
    await fillCredentials(context);
    await context.userEvent.click(
      await context.canvas.findByRole("button", { name: "最初からやり直す" }),
    );
    await expect(await context.canvas.findByLabelText("メールアドレス")).toHaveValue("");
    await expect(context.canvas.getByLabelText("パスワード")).toHaveValue("");
  },
});
