import { useSignIn } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useVerification } from "./useVerification.ts";

vi.mock("@clerk/react", () => ({ useSignIn: vi.fn() }));

const error = new Error("network");
const ok = async () => ({ error: null });
const fail = async () => ({ error });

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

const renderVerification = () => {
  const onRestart = vi.fn();
  const result = renderHook(() => useVerification({ onRestart }));
  return { result, onRestart };
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useVerification", () => {
  it("コードを確認できたら、セッションを有効にする", async () => {
    const signIn = mockSignIn();
    const { result } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBeNull();
    expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({ code: "123456" });
    expect(signIn.finalize).toHaveBeenCalledOnce();
  });

  it("コードを確認できなければ、セッションを有効にせずエラーを返す", async () => {
    const signIn = mockSignIn({ mfa: { verifyEmailCode: fail } });
    const { result } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBe(error);
    expect(signIn.finalize).not.toHaveBeenCalled();
  });

  it("コードを確認できてもログインが完了しなければ、エラーを返す", async () => {
    mockSignIn({ status: "needs_second_factor" });
    const { result } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBeInstanceOf(Error);
  });

  it("コードを送り直す", async () => {
    const signIn = mockSignIn();
    const { result } = renderVerification();

    expect(await result.current.sendCode()).toBeNull();
    expect(signIn.mfa.sendEmailCode).toHaveBeenCalledOnce();
  });

  it("コードを送り直せなければ、エラーを返す", async () => {
    mockSignIn({ mfa: { sendEmailCode: fail } });
    const { result } = renderVerification();

    expect(await result.current.sendCode()).toBe(error);
  });

  it("最初からやり直すと、ログインの状態を取り消してから戻る", async () => {
    const signIn = mockSignIn();
    const { result, onRestart } = renderVerification();
    await result.current.restart();

    expect(signIn.reset).toHaveBeenCalledBefore(onRestart);
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
