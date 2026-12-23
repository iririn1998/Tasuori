import { act } from "react";
import { useSignIn } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useVerificationCodeForm } from "./useVerificationCodeForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useSignIn: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const ok = async () => ({ error: null });
const fail = async () => ({ error: new Error("network") });

const mockSignIn = ({ mfa, ...values }: Record<string, unknown> & { mfa?: object } = {}) => {
  const signIn = {
    status: "complete",
    finalize: vi.fn(ok),
    reset: vi.fn(ok),
    mfa: { sendEmailCode: vi.fn(ok), verifyEmailCode: vi.fn(ok), ...mfa },
    ...values,
  };
  vi.mocked(useSignIn).mockReturnValue({ signIn } as unknown as ReturnType<typeof useSignIn>);
  return signIn;
};

const renderForm = () => {
  const onRestart = vi.fn();
  const result = renderHook(() => useVerificationCodeForm({ onRestart }));
  return { result, onRestart };
};

const submit = async () => {
  const { result } = renderForm();
  await act(async () => {
    result.current.form.setFieldValue("code", "123456");
    await result.current.form.handleSubmit();
  });
  return result;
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
  it("コードを確認できたら、セッションを有効にする", async () => {
    const signIn = mockSignIn();
    await submit();

    expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({ code: "123456" });
    expect(signIn.finalize).toHaveBeenCalledOnce();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("コードを確認できなければ、セッションを有効にせずエラーを伝え、入力を空に戻す", async () => {
    const signIn = mockSignIn({ mfa: { verifyEmailCode: fail } });
    const result = await submit();

    expect(signIn.finalize).not.toHaveBeenCalled();
    expectError("ログインできませんでした。時間をおいて再度お試しください。");
    expect(result.current.form.state.values.code).toBe("");
  });

  it("コードを確認できてもログインが完了しなければ、エラーを伝える", async () => {
    mockSignIn({ status: "needs_second_factor" });
    await submit();

    expectError("ログインできませんでした。時間をおいて再度お試しください。");
  });

  it("確認中に再び入力し終えても、二重に送信しない", async () => {
    const signIn = mockSignIn({ mfa: { verifyEmailCode: vi.fn(() => new Promise(() => {})) } });
    const { result } = renderForm();
    await act(async () => {
      result.current.form.setFieldValue("code", "123456");
      result.current.autoSubmit();
    });
    await act(async () => result.current.autoSubmit());

    expect(result.current.isPending).toBe(true);
    expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledOnce();
  });

  it("コードを再送したら、再送したことを伝える", async () => {
    const signIn = mockSignIn();
    const { result } = renderForm();
    await act(() => result.current.resend());

    expect(signIn.mfa.sendEmailCode).toHaveBeenCalledOnce();
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "確認コードを再送しました。",
    });
    expect(result.current.isResending).toBe(false);
  });

  it("コードを再送できなければ、再送できなかったことを伝える", async () => {
    mockSignIn({ mfa: { sendEmailCode: fail } });
    const { result } = renderForm();
    await act(() => result.current.resend());

    expectError("確認コードを再送できませんでした。時間をおいて再度お試しください。");
    expect(result.current.isResending).toBe(false);
  });

  it("最初からやり直すと、ログインの状態を取り消してから戻る", async () => {
    const signIn = mockSignIn();
    const { result, onRestart } = renderForm();
    await act(() => result.current.restart());

    expect(signIn.reset).toHaveBeenCalledBefore(onRestart);
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
