import { act } from "react";
import { useSignIn } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useNewPasswordForm } from "./useNewPasswordForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useSignIn: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

type Result = Promise<{ error: Error | null }>;

const ok = async (): Result => ({ error: null });
const fail = async (): Result => ({ error: new Error("network") });

const mockSignIn = ({ submitPassword = ok, finalize = ok } = {}) => {
  const signIn = {
    status: "complete",
    finalize: vi.fn(finalize),
    resetPasswordEmailCode: { submitPassword: vi.fn(submitPassword) },
  };
  vi.mocked(useSignIn).mockReturnValue({ signIn } as unknown as ReturnType<typeof useSignIn>);
  return signIn;
};

const submit = async () => {
  const { form } = renderHook(() => useNewPasswordForm()).current;
  await act(async () => {
    form.setFieldValue("password", "password123");
    await form.handleSubmit();
  });
};

const expectError = (message: string) => {
  expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({ status: "error", message });
};

beforeEach(() => {
  showSnackbar.mockClear();
});

describe("useNewPasswordForm", () => {
  it("パスワードを再設定して他の端末からログアウトし、セッションを有効にする", async () => {
    const signIn = mockSignIn();
    await submit();

    expect(signIn.resetPasswordEmailCode.submitPassword).toHaveBeenCalledExactlyOnceWith({
      password: "password123",
      signOutOfOtherSessions: true,
    });
    expect(signIn.finalize).toHaveBeenCalledOnce();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("パスワードを再設定できなければ、セッションを有効にせずエラーを伝える", async () => {
    const signIn = mockSignIn({ submitPassword: fail });
    await submit();

    expect(signIn.finalize).not.toHaveBeenCalled();
    expectError("パスワードを再設定できませんでした。時間をおいて再度お試しください。");
  });

  it("再設定後にログインできなければ、再設定は済んだことを伝えてログイン画面へ促す", async () => {
    mockSignIn({ finalize: fail });
    await submit();

    expectError(
      "パスワードを再設定しましたが、ログインできませんでした。ログイン画面からログインしてください。",
    );
  });
});
