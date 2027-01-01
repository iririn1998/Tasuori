import { finalizeSignIn, finalizeSignUp } from "./finalizeAuth.ts";

beforeEach(() => {
  vi.stubGlobal("location", { href: "http://localhost/login" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each([
  {
    name: "finalizeSignIn",
    finalizeAuth: (signIn: object) =>
      finalizeSignIn(signIn as Parameters<typeof finalizeSignIn>[0]),
    unsupportedStatus: "needs_second_factor",
    unsupportedMessage: "未対応のログイン状態です: needs_second_factor",
  },
  {
    name: "finalizeSignUp",
    finalizeAuth: (signUp: object) =>
      finalizeSignUp(signUp as Parameters<typeof finalizeSignUp>[0]),
    unsupportedStatus: "missing_requirements",
    unsupportedMessage: "未対応の登録状態です: missing_requirements",
  },
])("$name", ({ finalizeAuth, unsupportedStatus, unsupportedMessage }) => {
  const navigateTo = (decorateUrl: (url: string) => string) =>
    finalizeAuth({
      status: "complete",
      finalize: async (options: { navigate: (params: object) => void }) => {
        options.navigate({ decorateUrl });
        return { error: null };
      },
    });

  it("完了していれば、セッションを有効にする", async () => {
    const finalize = vi.fn(async () => ({ error: null }));

    expect(await finalizeAuth({ status: "complete", finalize })).toBeNull();
    expect(finalize).toHaveBeenCalledOnce();
  });

  it("セッションを有効にできなければ、そのエラーを返す", async () => {
    const error = new Error("network");

    expect(await finalizeAuth({ status: "complete", finalize: async () => ({ error }) })).toBe(
      error,
    );
  });

  it("完了していなければ、セッションを有効にせず、状態を含むエラーを返して記録する", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const finalize = vi.fn();

    const error = await finalizeAuth({ status: unsupportedStatus, finalize });

    expect(error).toEqual(new Error(unsupportedMessage));
    expect(console.error).toHaveBeenCalledExactlyOnceWith(error);
    expect(finalize).not.toHaveBeenCalled();
  });

  it("Clerk が外部の URL を返したら、その URL のホームへ移動する", async () => {
    await navigateTo((url) => `https://example.com${url}`);

    expect(window.location.href).toBe("https://example.com/");
  });

  it("Clerk がアプリ内の URL を返したら、移動しない", async () => {
    await navigateTo((url) => url);

    expect(window.location.href).toBe("http://localhost/login");
  });
});
