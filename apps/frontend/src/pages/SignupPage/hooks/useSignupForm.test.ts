import { act } from "react";
import { useSignUp } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useSignupForm } from "./useSignupForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useSignUp: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const ok = async () => ({ error: null });
const fail = async () => ({ error: new Error("network") });

const mockSignUp = (values: Record<string, unknown>) => {
  const signUp = {
    status: "complete",
    missingFields: [],
    unverifiedFields: [],
    password: vi.fn(ok),
    finalize: vi.fn(ok),
    verifications: { sendEmailCode: vi.fn(ok) },
    ...values,
  };
  vi.mocked(useSignUp).mockReturnValue({ signUp } as unknown as ReturnType<typeof useSignUp>);
  return signUp;
};

const submit = async () => {
  const onVerificationRequired = vi.fn();
  const { form } = renderHook(() => useSignupForm({ onVerificationRequired })).current;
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
    message: "アカウントを登録できませんでした。時間をおいて再度お試しください。",
  });
};

beforeEach(() => {
  showSnackbar.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useSignupForm", () => {
  it("登録が完了したら、セッションを有効にする", async () => {
    const signUp = mockSignUp({});
    const { onVerificationRequired } = await submit();

    expect(signUp.password).toHaveBeenCalledExactlyOnceWith({
      emailAddress: "user@example.com",
      password: "password123",
    });
    expect(signUp.finalize).toHaveBeenCalledOnce();
    expect(onVerificationRequired).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("登録に失敗したら、セッションを有効にせずエラーを伝える", async () => {
    const signUp = mockSignUp({ password: fail });
    await submit();

    expect(signUp.finalize).not.toHaveBeenCalled();
    expectError();
  });

  it("残りがメールアドレスの確認だけなら、確認コードを送信して入力へ進む", async () => {
    const signUp = mockSignUp({
      status: "missing_requirements",
      unverifiedFields: ["email_address"],
    });
    const { onVerificationRequired } = await submit();

    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledOnce();
    expect(onVerificationRequired).toHaveBeenCalledOnce();
    expect(signUp.finalize).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("確認コードを送信できなければ、入力へ進まずエラーを伝える", async () => {
    mockSignUp({
      status: "missing_requirements",
      unverifiedFields: ["email_address"],
      verifications: { sendEmailCode: fail },
    });
    const { onVerificationRequired } = await submit();

    expect(onVerificationRequired).not.toHaveBeenCalled();
    expectError();
  });

  it.each([
    ["メールアドレス以外の項目が足りない", "missing_requirements", ["username"], ["email_address"]],
    ["メールアドレス以外の確認が必要な", "missing_requirements", [], ["phone_number"]],
    ["登録が破棄された", "abandoned", [], ["email_address"]],
  ])(
    "%s場合は、確認コードを送信せずエラーを伝える",
    async (_, status, missingFields, unverifiedFields) => {
      const signUp = mockSignUp({ status, missingFields, unverifiedFields });
      const { onVerificationRequired } = await submit();

      expect(signUp.verifications.sendEmailCode).not.toHaveBeenCalled();
      expect(onVerificationRequired).not.toHaveBeenCalled();
      expectError();
    },
  );
});
