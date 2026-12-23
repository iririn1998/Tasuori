import { act } from "react";
import { useSignIn } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useEmailForm } from "./useEmailForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useSignIn: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

type Result = Promise<{ error: Error | null }>;

const ok = async (): Result => ({ error: null });
const fail = async (): Result => ({ error: new Error("network") });

const mockSignIn = ({ create = ok, sendCode = ok } = {}) => {
  const signIn = { create: vi.fn(create), resetPasswordEmailCode: { sendCode: vi.fn(sendCode) } };
  vi.mocked(useSignIn).mockReturnValue({ signIn } as unknown as ReturnType<typeof useSignIn>);
  return signIn;
};

const submit = async () => {
  const onCodeSent = vi.fn();
  const { form } = renderHook(() => useEmailForm({ onCodeSent })).current;
  await act(async () => {
    form.setFieldValue("email", "user@example.com");
    await form.handleSubmit();
  });
  return { onCodeSent };
};

const expectError = () => {
  expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
    status: "error",
    message: "パスワードを再設定できませんでした。時間をおいて再度お試しください。",
  });
};

beforeEach(() => {
  showSnackbar.mockClear();
});

describe("useEmailForm", () => {
  it("入力したメールアドレスに確認コードを送信して、コードの入力へ進む", async () => {
    const signIn = mockSignIn();
    const { onCodeSent } = await submit();

    expect(signIn.create).toHaveBeenCalledExactlyOnceWith({ identifier: "user@example.com" });
    expect(signIn.resetPasswordEmailCode.sendCode).toHaveBeenCalledOnce();
    expect(onCodeSent).toHaveBeenCalledOnce();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("メールアドレスを受け付けられなければ、確認コードを送信せずエラーを伝える", async () => {
    const signIn = mockSignIn({ create: fail });
    const { onCodeSent } = await submit();

    expect(signIn.resetPasswordEmailCode.sendCode).not.toHaveBeenCalled();
    expect(onCodeSent).not.toHaveBeenCalled();
    expectError();
  });

  it("確認コードを送信できなければ、入力へ進まずエラーを伝える", async () => {
    mockSignIn({ sendCode: fail });
    const { onCodeSent } = await submit();

    expect(onCodeSent).not.toHaveBeenCalled();
    expectError();
  });
});
