import { act } from "react";
import { useSignIn } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useVerificationCodeForm } from "./useVerificationCodeForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useSignIn: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const ok = async () => ({ error: null });
const fail = async () => ({ error: new Error("network") });

const mockSignIn = ({
  resetPasswordEmailCode,
  ...values
}: Record<string, unknown> & { resetPasswordEmailCode?: object } = {}) => {
  const signIn = {
    status: "needs_new_password",
    finalize: vi.fn(ok),
    reset: vi.fn(ok),
    resetPasswordEmailCode: {
      sendCode: vi.fn(ok),
      verifyCode: vi.fn(ok),
      ...resetPasswordEmailCode,
    },
    ...values,
  };
  vi.mocked(useSignIn).mockReturnValue({ signIn } as unknown as ReturnType<typeof useSignIn>);
  return signIn;
};

const renderForm = () => {
  const onVerified = vi.fn();
  const onRestart = vi.fn();
  const result = renderHook(() => useVerificationCodeForm({ onVerified, onRestart }));
  return { result, onVerified, onRestart };
};

const submit = async () => {
  const { result, onVerified } = renderForm();
  await act(async () => {
    result.current.form.setFieldValue("code", "123456");
    await result.current.form.handleSubmit();
  });
  return { result, onVerified };
};

const expectError = (message: string) => {
  expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({ status: "error", message });
};

beforeEach(() => {
  showSnackbar.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useVerificationCodeForm", () => {
  it("コードを確認できたら、セッションを有効にせず新しいパスワードの設定へ進む", async () => {
    const signIn = mockSignIn();
    const { onVerified } = await submit();

    expect(signIn.resetPasswordEmailCode.verifyCode).toHaveBeenCalledExactlyOnceWith({
      code: "123456",
    });
    expect(onVerified).toHaveBeenCalledOnce();
    expect(signIn.finalize).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("コードを確認できなければ、先へ進まずエラーを伝え、入力を空に戻す", async () => {
    mockSignIn({ resetPasswordEmailCode: { verifyCode: fail } });
    const { result, onVerified } = await submit();

    expect(onVerified).not.toHaveBeenCalled();
    expectError("パスワードを再設定できませんでした。時間をおいて再度お試しください。");
    expect(result.current.form.state.values.code).toBe("");
  });

  it("新しいパスワードが不要な状態になったら、先へ進まずセッションを有効にする", async () => {
    const signIn = mockSignIn({ status: "complete" });
    const { onVerified } = await submit();

    expect(signIn.finalize).toHaveBeenCalledOnce();
    expect(onVerified).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("コードを確認できても未対応の状態なら、エラーを伝える", async () => {
    mockSignIn({ status: "needs_second_factor" });
    const { onVerified } = await submit();

    expect(onVerified).not.toHaveBeenCalled();
    expectError("パスワードを再設定できませんでした。時間をおいて再度お試しください。");
  });

  it("確認中に再び入力し終えても、二重に送信しない", async () => {
    const signIn = mockSignIn({
      resetPasswordEmailCode: { verifyCode: vi.fn(() => new Promise(() => {})) },
    });
    const { result } = renderForm();
    await act(async () => {
      result.current.form.setFieldValue("code", "123456");
      result.current.autoSubmit();
    });
    await act(async () => result.current.autoSubmit());

    expect(result.current.isPending).toBe(true);
    expect(signIn.resetPasswordEmailCode.verifyCode).toHaveBeenCalledOnce();
  });

  it("コードを再送したら、再送したことを伝える", async () => {
    const signIn = mockSignIn();
    const { result } = renderForm();
    await act(() => result.current.resend());

    expect(signIn.resetPasswordEmailCode.sendCode).toHaveBeenCalledOnce();
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "確認コードを再送しました。",
    });
    expect(result.current.isResending).toBe(false);
  });

  it("コードを再送できなければ、再送できなかったことを伝える", async () => {
    mockSignIn({ resetPasswordEmailCode: { sendCode: fail } });
    const { result } = renderForm();
    await act(() => result.current.resend());

    expectError("確認コードを再送できませんでした。時間をおいて再度お試しください。");
    expect(result.current.isResending).toBe(false);
  });

  it("最初からやり直すと、再設定の状態を取り消してから戻る", async () => {
    const signIn = mockSignIn();
    const { result, onRestart } = renderForm();
    await act(() => result.current.restart());

    expect(signIn.reset).toHaveBeenCalledBefore(onRestart);
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
