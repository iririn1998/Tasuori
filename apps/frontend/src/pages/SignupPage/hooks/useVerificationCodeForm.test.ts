import { act } from "react";
import { useSignUp } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useVerificationCodeForm } from "./useVerificationCodeForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useSignUp: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const ok = async () => ({ error: null });
const fail = async () => ({ error: new Error("network") });

const mockSignUp = ({
  verifications,
  ...values
}: Record<string, unknown> & { verifications?: object } = {}) => {
  const signUp = {
    status: "complete",
    finalize: vi.fn(ok),
    reset: vi.fn(ok),
    verifications: { sendEmailCode: vi.fn(ok), verifyEmailCode: vi.fn(ok), ...verifications },
    ...values,
  };
  vi.mocked(useSignUp).mockReturnValue({ signUp } as unknown as ReturnType<typeof useSignUp>);
  return signUp;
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
    const signUp = mockSignUp();
    await submit();

    expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({
      code: "123456",
    });
    expect(signUp.finalize).toHaveBeenCalledOnce();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("コードを確認できなければ、セッションを有効にせずエラーを伝え、入力を空に戻す", async () => {
    const signUp = mockSignUp({ verifications: { verifyEmailCode: fail } });
    const result = await submit();

    expect(signUp.finalize).not.toHaveBeenCalled();
    expectError("アカウントを登録できませんでした。時間をおいて再度お試しください。");
    expect(result.current.form.state.values.code).toBe("");
  });

  it("コードを確認できても登録が完了しなければ、エラーを伝える", async () => {
    mockSignUp({ status: "missing_requirements" });
    await submit();

    expectError("アカウントを登録できませんでした。時間をおいて再度お試しください。");
  });

  it("確認中に再び入力し終えても、二重に送信しない", async () => {
    const signUp = mockSignUp({
      verifications: { verifyEmailCode: vi.fn(() => new Promise(() => {})) },
    });
    const { result } = renderForm();
    await act(async () => {
      result.current.form.setFieldValue("code", "123456");
      result.current.autoSubmit();
    });
    await act(async () => result.current.autoSubmit());

    expect(result.current.isPending).toBe(true);
    expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledOnce();
  });

  it("コードを再送したら、再送したことを伝える", async () => {
    const signUp = mockSignUp();
    const { result } = renderForm();
    await act(() => result.current.resend());

    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledOnce();
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "確認コードを再送しました。",
    });
    expect(result.current.isResending).toBe(false);
  });

  it("コードを再送できなければ、再送できなかったことを伝える", async () => {
    mockSignUp({ verifications: { sendEmailCode: fail } });
    const { result } = renderForm();
    await act(() => result.current.resend());

    expectError("確認コードを再送できませんでした。時間をおいて再度お試しください。");
    expect(result.current.isResending).toBe(false);
  });

  it("最初からやり直すと、登録の状態を取り消してから戻る", async () => {
    const signUp = mockSignUp();
    const { result, onRestart } = renderForm();
    await act(() => result.current.restart());

    expect(signUp.reset).toHaveBeenCalledBefore(onRestart);
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
