import { act } from "react";
import { useSignIn } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useLoginForm } from "./useLoginForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useSignIn: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const ok = async () => ({ error: null });
const fail = async () => ({ error: new Error("network") });

const mockSignIn = (values: Record<string, unknown>) => {
  const signIn = {
    status: "complete",
    supportedSecondFactors: [],
    password: vi.fn(ok),
    finalize: vi.fn(ok),
    mfa: { sendEmailCode: vi.fn(ok) },
    ...values,
  };
  vi.mocked(useSignIn).mockReturnValue({ signIn } as unknown as ReturnType<typeof useSignIn>);
  return signIn;
};

const submit = async () => {
  const onVerificationRequired = vi.fn();
  const { form } = renderHook(() => useLoginForm({ onVerificationRequired })).current;
  await act(async () => {
    form.setFieldValue("email", "user@example.com");
    form.setFieldValue("password", "password123");
    await form.handleSubmit();
  });
  return { onVerificationRequired };
};

const expectError = () => {
  expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
    status: "error",
    message: "ログインできませんでした。時間をおいて再度お試しください。",
  });
};

beforeEach(() => {
  showSnackbar.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useLoginForm", () => {
  it("ログインが完了したら、セッションを有効にする", async () => {
    const signIn = mockSignIn({});
    const { onVerificationRequired } = await submit();

    expect(signIn.password).toHaveBeenCalledExactlyOnceWith({
      emailAddress: "user@example.com",
      password: "password123",
    });
    expect(signIn.finalize).toHaveBeenCalledOnce();
    expect(onVerificationRequired).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("ログインに失敗したら、セッションを有効にせずエラーを伝える", async () => {
    const signIn = mockSignIn({ password: fail });
    await submit();

    expect(signIn.finalize).not.toHaveBeenCalled();
    expectError();
  });

  it("新しい端末からのログインなら、確認コードを送信して入力へ進む", async () => {
    const signIn = mockSignIn({
      status: "needs_client_trust",
      supportedSecondFactors: [{ strategy: "phone_code" }, { strategy: "email_code" }],
    });
    const { onVerificationRequired } = await submit();

    expect(signIn.mfa.sendEmailCode).toHaveBeenCalledOnce();
    expect(onVerificationRequired).toHaveBeenCalledOnce();
    expect(signIn.finalize).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("確認コードを送信できなければ、入力へ進まずエラーを伝える", async () => {
    mockSignIn({
      status: "needs_client_trust",
      supportedSecondFactors: [{ strategy: "email_code" }],
      mfa: { sendEmailCode: fail },
    });
    const { onVerificationRequired } = await submit();

    expect(onVerificationRequired).not.toHaveBeenCalled();
    expectError();
  });

  it.each([
    ["新しい端末の確認にメールを使えない", "needs_client_trust", "phone_code"],
    ["二段階認証が必要な", "needs_second_factor", "email_code"],
  ])("%s場合は、確認コードを送信せずエラーを伝える", async (_, status, strategy) => {
    const signIn = mockSignIn({ status, supportedSecondFactors: [{ strategy }] });
    const { onVerificationRequired } = await submit();

    expect(signIn.mfa.sendEmailCode).not.toHaveBeenCalled();
    expect(onVerificationRequired).not.toHaveBeenCalled();
    expectError();
  });
});
