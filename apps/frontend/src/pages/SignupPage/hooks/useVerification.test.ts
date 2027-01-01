import { useSignUp } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useVerification } from "./useVerification.ts";

vi.mock("@clerk/react", () => ({ useSignUp: vi.fn() }));

const error = new Error("network");
const ok = async () => ({ error: null });
const fail = async () => ({ error });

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
    const signUp = mockSignUp();
    const { result } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBeNull();
    expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledExactlyOnceWith({
      code: "123456",
    });
    expect(signUp.finalize).toHaveBeenCalledOnce();
  });

  it("コードを確認できなければ、セッションを有効にせずエラーを返す", async () => {
    const signUp = mockSignUp({ verifications: { verifyEmailCode: fail } });
    const { result } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBe(error);
    expect(signUp.finalize).not.toHaveBeenCalled();
  });

  it("コードを確認できても登録が完了しなければ、エラーを返す", async () => {
    mockSignUp({ status: "missing_requirements" });
    const { result } = renderVerification();

    expect(await result.current.verify({ code: "123456" })).toBeInstanceOf(Error);
  });

  it("コードを送り直す", async () => {
    const signUp = mockSignUp();
    const { result } = renderVerification();

    expect(await result.current.sendCode()).toBeNull();
    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledOnce();
  });

  it("コードを送り直せなければ、エラーを返す", async () => {
    mockSignUp({ verifications: { sendEmailCode: fail } });
    const { result } = renderVerification();

    expect(await result.current.sendCode()).toBe(error);
  });

  it("最初からやり直すと、登録の状態を取り消してから戻る", async () => {
    const signUp = mockSignUp();
    const { result, onRestart } = renderVerification();
    await result.current.restart();

    expect(signUp.reset).toHaveBeenCalledBefore(onRestart);
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
