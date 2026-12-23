import type { useSignUp } from "@clerk/react";
import { finalizeSignUp } from "./finalizeSignUp.ts";

type SignUp = ReturnType<typeof useSignUp>["signUp"];

const createSignUp = (signUp: Record<string, unknown>) => signUp as unknown as SignUp;

const createNavigatingSignUp = (decorateUrl: (url: string) => string) =>
  createSignUp({
    status: "complete",
    finalize: async (options: { navigate: (params: object) => void }) => {
      options.navigate({ decorateUrl });
      return { error: null };
    },
  });

beforeEach(() => {
  vi.stubGlobal("location", { href: "http://localhost/signup" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("finalizeSignUp", () => {
  it("登録が完了していれば、セッションを有効にする", async () => {
    const finalize = vi.fn(async () => ({ error: null }));

    expect(await finalizeSignUp(createSignUp({ status: "complete", finalize }))).toBeNull();
    expect(finalize).toHaveBeenCalledOnce();
  });

  it("セッションを有効にできなければ、そのエラーを返す", async () => {
    const error = new Error("network");
    const signUp = createSignUp({ status: "complete", finalize: async () => ({ error }) });

    expect(await finalizeSignUp(signUp)).toBe(error);
  });

  it("登録が完了していなければ、セッションを有効にせず、状態を含むエラーを返して記録する", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const finalize = vi.fn();

    const error = await finalizeSignUp(createSignUp({ status: "missing_requirements", finalize }));

    expect(error).toEqual(new Error("未対応の登録状態です: missing_requirements"));
    expect(console.error).toHaveBeenCalledExactlyOnceWith(error);
    expect(finalize).not.toHaveBeenCalled();
  });

  it("Clerk が外部の URL を返したら、その URL のホームへ移動する", async () => {
    await finalizeSignUp(createNavigatingSignUp((url) => `https://example.com${url}`));

    expect(window.location.href).toBe("https://example.com/");
  });

  it("Clerk がアプリ内の URL を返したら、移動しない", async () => {
    await finalizeSignUp(createNavigatingSignUp((url) => url));

    expect(window.location.href).toBe("http://localhost/signup");
  });
});
