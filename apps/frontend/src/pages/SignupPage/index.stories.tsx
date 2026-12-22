import { useSignUp } from "@clerk/react";
import { ClerkAPIResponseError } from "@clerk/react/errors";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked, spyOn, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { SignupPage } from "./index.tsx";

type SignUpValue = ReturnType<typeof useSignUp>;

type SignUpResult = Promise<{ error: ClerkAPIResponseError | null }>;

const ok = (): SignUpResult => Promise.resolve({ error: null });

const apiError = (code: string): SignUpResult => {
  const error = new ClerkAPIResponseError("error", {
    data: [{ code, message: code }],
    status: 422,
  });
  return Promise.resolve({ error });
};

const complete = (): SignUpResult => {
  Object.assign(mocked(useSignUp)().signUp, { status: "complete" });
  return ok();
};

const mockSignUp = (signUp: Record<string, unknown>) => {
  mocked(useSignUp).mockReturnValue({
    signUp: {
      status: "missing_requirements",
      missingFields: [],
      unverifiedFields: [],
      password: fn(ok),
      finalize: fn(ok),
      ...signUp,
    },
    errors: {
      fields: {
        firstName: null,
        lastName: null,
        emailAddress: null,
        phoneNumber: null,
        password: null,
        username: null,
        code: null,
        captcha: null,
        legalAccepted: null,
      },
      raw: null,
      global: null,
    },
    fetchStatus: "idle",
  } as unknown as SignUpValue);
};

const fillCredentials = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  nickname = "たすおり",
) => {
  await userEvent.type(await canvas.findByLabelText("ユーザー名"), nickname);
  await userEvent.type(canvas.getByLabelText("メールアドレス"), "user@example.com");
  await userEvent.type(canvas.getByLabelText("パスワード"), "password123");
  await userEvent.click(canvas.getByRole("button", { name: "登録する" }));
};

const typeCode = async (
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  code: string,
) => {
  await userEvent.type(await canvas.findByRole("textbox", { name: "1 桁目" }), code);
};

const meta = preview.meta({
  component: SignupPage,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mockSignUp({});
  },
});

export const Default = meta.story();

export const SignUpComplete = meta.story({
  beforeEach: () => {
    mockSignUp({ password: fn(complete) });
  },
  play: async (context) => {
    await fillCredentials(context);
    const { signUp } = mocked(useSignUp)();
    await waitFor(() => expect(signUp.finalize).toHaveBeenCalledOnce());
    await expect(signUp.password).toHaveBeenCalledExactlyOnceWith({
      firstName: "たすおり",
      emailAddress: "user@example.com",
      password: "password123",
    });
  },
});

export const NicknameWithSpaces = meta.story({
  beforeEach: () => {
    mockSignUp({ password: fn(complete) });
  },
  play: async (context) => {
    await fillCredentials(context, " たす おり ");
    const { signUp } = mocked(useSignUp)();
    await waitFor(() =>
      expect(signUp.password).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ firstName: "たす おり" }),
      ),
    );
  },
});

export const Pending = meta.story({
  beforeEach: () => {
    mockSignUp({ password: fn(() => new Promise(() => {})) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const WithError = meta.story({
  beforeEach: () => {
    mockSignUp({ password: fn(() => apiError("form_identifier_exists")) });
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "このメールアドレスは既に登録されています。",
    );
  },
});

export const MissingFields = meta.story({
  beforeEach: () => {
    spyOn(console, "error").mockImplementation(() => {});
    mockSignUp({ missingFields: ["username"], unverifiedFields: ["email_address"] });
  },
  play: async (context) => {
    await fillCredentials(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "アカウントを登録できませんでした。時間をおいて再度お試しください。",
    );
    await expect(console.error).toHaveBeenCalledWith(
      new Error("未対応の登録状態です: missing_requirements"),
    );
  },
});

export const ValidationError = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("メールアドレス"), "user");
    await userEvent.click(canvas.getByRole("button", { name: "登録する" }));
    await expect(canvas.getByText("ユーザー名を入力してください。")).toBeVisible();
    await expect(canvas.getByText("メールアドレスの形式で入力してください。")).toBeVisible();
    await expect(canvas.getByText("パスワードを入力してください。")).toBeVisible();
    await userEvent.type(canvas.getByLabelText("パスワード"), "1234567");
    await expect(canvas.getByText("パスワードは 8 文字以上で入力してください。")).toBeVisible();
  },
});

const needsVerification = (verifications: Record<string, unknown>) => {
  mockSignUp({
    unverifiedFields: ["email_address"],
    emailAddress: "user@example.com",
    reset: fn(ok),
    verifications: { sendEmailCode: fn(ok), verifyEmailCode: fn(ok), ...verifications },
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
    const { signUp } = mocked(useSignUp)();
    await waitFor(() => expect(signUp.finalize).toHaveBeenCalledOnce());
    await expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({
      code: "123456",
    });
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
    const { signUp } = mocked(useSignUp)();
    await waitFor(() =>
      expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({
        code: "123456",
      }),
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
    const { signUp } = mocked(useSignUp)();
    await waitFor(() =>
      expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({
        code: "123456",
      }),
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
    const { signUp } = mocked(useSignUp)();
    await expect(signUp.verifications.verifyEmailCode).not.toHaveBeenCalled();
    await context.userEvent.type(context.canvas.getByRole("textbox", { name: "4 桁目" }), "456");
    await expect(
      context.canvas.queryByText("確認コードは 6 桁の数字で入力してください。"),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({
        code: "123456",
      }),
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
    const { signUp } = mocked(useSignUp)();
    await expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledOnce();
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
      "アカウントを登録できませんでした。時間をおいて再度お試しください。",
    );
    await expect(console.error).toHaveBeenCalledWith(
      new Error("未対応の登録状態です: missing_requirements"),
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
