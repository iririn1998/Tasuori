import { act } from "react";
import { renderHook } from "@/test/renderHook.ts";
import {
  useVerificationCodeForm,
  type UseVerificationCodeFormOptions,
} from "./useVerificationCodeForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const ok = async () => null;
const fail = async () => new Error("network");

const renderForm = (options: Partial<UseVerificationCodeFormOptions> = {}) =>
  renderHook(() =>
    useVerificationCodeForm({
      verify: ok,
      sendCode: ok,
      errorMessageOf: (error, fallback = "確認できませんでした。") =>
        `${error.message}: ${fallback}`,
      ...options,
    }),
  );

const submit = async (options: Partial<UseVerificationCodeFormOptions>) => {
  const result = renderForm(options);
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
});

describe("useVerificationCodeForm", () => {
  it("入力したコードを確認し、確認できたら何も伝えない", async () => {
    const verify = vi.fn(ok);
    await submit({ verify });

    expect(verify).toHaveBeenCalledExactlyOnceWith({ code: "123456" });
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("コードを確認できなければ、エラーを伝え、入力を空に戻す", async () => {
    const result = await submit({ verify: fail });

    expectError("network: 確認できませんでした。");
    expect(result.current.form.state.values.code).toBe("");
  });

  it("確認中に再び入力し終えても、二重に送信しない", async () => {
    const verify = vi.fn(() => new Promise<null>(() => {}));
    const result = renderForm({ verify });
    await act(async () => {
      result.current.form.setFieldValue("code", "123456");
      result.current.autoSubmit();
    });
    await act(async () => result.current.autoSubmit());

    expect(result.current.isPending).toBe(true);
    expect(verify).toHaveBeenCalledOnce();
  });

  it("コードを再送したら、再送したことを伝える", async () => {
    const sendCode = vi.fn(ok);
    const result = renderForm({ sendCode });
    await act(() => result.current.resend());

    expect(sendCode).toHaveBeenCalledOnce();
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "確認コードを再送しました。",
    });
    expect(result.current.isResending).toBe(false);
  });

  it("コードを再送できなければ、再送できなかったことを伝える", async () => {
    const result = renderForm({ sendCode: fail });
    await act(() => result.current.resend());

    expectError("network: 確認コードを再送できませんでした。時間をおいて再度お試しください。");
    expect(result.current.isResending).toBe(false);
  });
});
