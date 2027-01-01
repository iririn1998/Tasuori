import { useSignIn } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useVerification } from "./useVerification.ts";

vi.mock("@clerk/react", () => ({ useSignIn: vi.fn() }));

const error = new Error("network");
const ok = async () => ({ error: null });
const fail = async () => ({ error });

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

const renderVerification = () => {
  const onVerified = vi.fn();
  const onRestart = vi.fn();
  const result = renderHook(() => useVerification({ onVerified, onRestart }));
  return { result, onVerified, onRestart };
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useVerification", () => {
  it("コードを確認できたら、セッションを有効にせず新しいパスワードの設定へ進む", async () => {
    const signIn = mockSignIn();
    const { result, onVerified } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBeNull();
    expect(signIn.resetPasswordEmailCode.verifyCode).toHaveBeenCalledExactlyOnceWith({
      code: "123456",
    });
    expect(onVerified).toHaveBeenCalledOnce();
    expect(signIn.finalize).not.toHaveBeenCalled();
  });

  it("コードを確認できなければ、先へ進まずエラーを返す", async () => {
    mockSignIn({ resetPasswordEmailCode: { verifyCode: fail } });
    const { result, onVerified } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBe(error);
    expect(onVerified).not.toHaveBeenCalled();
  });

  it("新しいパスワードが不要な状態になったら、先へ進まずセッションを有効にする", async () => {
    const signIn = mockSignIn({ status: "complete" });
    const { result, onVerified } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBeNull();
    expect(signIn.finalize).toHaveBeenCalledOnce();
    expect(onVerified).not.toHaveBeenCalled();
  });

  it("コードを確認できても未対応の状態なら、エラーを返す", async () => {
    mockSignIn({ status: "needs_second_factor" });
    const { result, onVerified } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBeInstanceOf(Error);
    expect(onVerified).not.toHaveBeenCalled();
  });

  it("コードを送り直す", async () => {
    const signIn = mockSignIn();
    const { result } = renderVerification();

    expect(await result.current.sendCode()).toBeNull();
    expect(signIn.resetPasswordEmailCode.sendCode).toHaveBeenCalledOnce();
  });

  it("コードを送り直せなければ、エラーを返す", async () => {
    mockSignIn({ resetPasswordEmailCode: { sendCode: fail } });
    const { result } = renderVerification();

    expect(await result.current.sendCode()).toBe(error);
  });

  it("最初からやり直すと、再設定の状態を取り消してから戻る", async () => {
    const signIn = mockSignIn();
    const { result, onRestart } = renderVerification();
    await result.current.restart();

    expect(signIn.reset).toHaveBeenCalledBefore(onRestart);
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
