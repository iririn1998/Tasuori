import { useSignIn } from "@clerk/react";
import { ClerkAPIResponseError } from "@clerk/react/errors";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked, waitFor } from "storybook/test";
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

export const Default = meta.story({
  name: "ログイン画面に戻るリンクを表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "ログイン画面に戻る" })).toHaveAttribute(
      "href",
      "/login",
    );
  },
});

export const Pending = meta.story({
  name: "確認コードの送信中は、処理中と表示する",
  beforeEach: () => {
    mockSignIn({ create: fn(() => new Promise(() => {})) });
  },
  play: async (context) => {
    await submitEmail(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const WithError = meta.story({
  name: "確認コードを送信できなければ、エラーを表示する",
  beforeEach: () => {
    mockSignIn({ create: fn(() => apiError("form_identifier_not_found")) });
  },
  play: async (context) => {
    await submitEmail(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "確認コードを送信できませんでした。メールアドレスを確認してください。",
    );
  },
});

export const ValidationError = meta.story({
  name: "メールアドレスに誤りがあれば、エラーを表示する",
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user");
    await userEvent.click(canvas.getByRole("button", { name: "確認コードを送信する" }));
    await expect(canvas.getByText("メールアドレスの形式で入力してください。")).toBeVisible();
  },
});

export const EmptyEmail = meta.story({
  name: "メールアドレスが空なら、エラーを表示して確認コードを送信しない",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "確認コードを送信する" }));
    await expect(canvas.getByText("メールアドレスを入力してください。")).toBeVisible();
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.create).not.toHaveBeenCalled();
  },
});

export const VerificationCode = meta.story({
  name: "入力したメールアドレスに確認コードを送信し、送信先を表示して入力欄にフォーカスする",
  play: async (context) => {
    await submitEmail(context);
    await expect(
      await context.canvas.findByRole("heading", { name: "確認コードの入力" }),
    ).toBeVisible();
    const firstDigit = context.canvas.getByRole("textbox", { name: "1 桁目" });
    await expect(firstDigit).toHaveFocus();
    await expect(firstDigit).toHaveAccessibleDescription(
      "user@example.com に確認コードを送信しました。メールに記載された 6 桁のコードを入力してください。入力すると自動で確認します。",
    );
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.create).toHaveBeenCalledExactlyOnceWith({ identifier: "user@example.com" });
  },
});

export const VerificationCodeWithoutEmail = meta.story({
  name: "送信先のメールアドレスがわからなければ、「入力したメールアドレス」と表示する",
  beforeEach: () => {
    mockSignIn({ identifier: null });
  },
  play: async (context) => {
    await submitEmail(context);
    await expect(
      await context.canvas.findByText(/入力したメールアドレス に確認コードを送信しました。/),
    ).toBeVisible();
  },
});

export const VerificationCodeIncomplete = meta.story({
  name: "確認コードが足りないまま送信したら、エラーを表示して確認しない",
  play: async (context) => {
    await submitEmail(context);
    await context.userEvent.type(
      await context.canvas.findByRole("textbox", { name: "1 桁目" }),
      "123",
    );
    await context.userEvent.click(context.canvas.getByRole("button", { name: "確認する" }));
    await expect(
      context.canvas.getByText("確認コードは 6 桁の数字で入力してください。"),
    ).toBeVisible();
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.resetPasswordEmailCode.verifyCode).not.toHaveBeenCalled();
  },
});

export const VerificationCodeVerifying = meta.story({
  name: "確認コードを入力し終えると自動で確認し、確認中は他の操作をできないようにする",
  beforeEach: () => {
    mockSignIn({ resetPasswordEmailCode: { verifyCode: fn(() => new Promise(() => {})) } });
  },
  play: async (context) => {
    await submitCode(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(context.canvas.getByRole("button", { name: "コードを再送する" })).toBeDisabled();
    await expect(context.canvas.getByRole("button", { name: "最初からやり直す" })).toBeDisabled();
  },
});

export const VerificationCodeError = meta.story({
  name: "確認コードが違ったら、エラーを表示し、入力欄を空にして先頭にフォーカスする",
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

export const VerificationCodeResent = meta.story({
  name: "確認コードを再送したら、再送したことを表示する",
  play: async (context) => {
    await submitEmail(context);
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
    mockSignIn({
      resetPasswordEmailCode: {
        sendCode: fn(() => new Promise(() => {})).mockImplementationOnce(ok),
      },
    });
  },
  play: async (context) => {
    await submitEmail(context);
    const resend = await context.canvas.findByRole("button", { name: "コードを再送する" });
    await context.userEvent.click(resend);
    await waitFor(() => expect(resend).toHaveAttribute("aria-disabled", "true"));
    await expect(context.canvas.getByRole("button", { name: "最初からやり直す" })).toBeDisabled();
  },
});

export const VerificationCodeRestart = meta.story({
  name: "確認コードの入力を最初からやり直すと、空のメールアドレスの入力に戻る",
  play: async (context) => {
    await submitEmail(context);
    await context.userEvent.click(
      await context.canvas.findByRole("button", { name: "最初からやり直す" }),
    );
    await expect(await context.canvas.findByLabelText("メールアドレス")).toHaveValue("");
  },
});

export const NewPassword = meta.story({
  name: "確認コードを確認できたら、新しいパスワードに必要な文字数を案内して入力欄にフォーカスする",
  play: async (context) => {
    await submitCode(context);
    await expect(
      await context.canvas.findByRole("heading", { name: "新しいパスワードの設定" }),
    ).toBeVisible();
    const password = context.canvas.getByLabelText("新しいパスワード");
    await expect(password).toHaveFocus();
    await expect(password).toHaveAccessibleDescription("8 文字以上で入力してください。");
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.resetPasswordEmailCode.verifyCode).toHaveBeenCalledExactlyOnceWith({
      code: "123456",
    });
  },
});

export const NewPasswordPending = meta.story({
  name: "新しいパスワードの設定中は、処理中と表示する",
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
  name: "新しいパスワードを設定できなければ、エラーを表示する",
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
  },
});

export const NewPasswordValidationError = meta.story({
  name: "新しいパスワードが短ければ、エラーを表示して設定しない",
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

export const EmptyNewPassword = meta.story({
  name: "新しいパスワードが空なら、エラーを表示して設定しない",
  play: async (context) => {
    await submitCode(context);
    await context.userEvent.click(await context.canvas.findByRole("button", { name: "設定する" }));
    await expect(context.canvas.getByText("パスワードを入力してください。")).toBeVisible();
    const { signIn } = mocked(useSignIn)();
    await expect(signIn.resetPasswordEmailCode.submitPassword).not.toHaveBeenCalled();
  },
});
