import type { useSignIn } from "@clerk/react";
import { finalizeSignIn } from "./finalizeSignIn.ts";

type SignIn = ReturnType<typeof useSignIn>["signIn"];

const createSignIn = (signIn: Record<string, unknown>) => signIn as unknown as SignIn;

const createNavigatingSignIn = (decorateUrl: (url: string) => string) =>
  createSignIn({
    status: "complete",
    finalize: async (options: { navigate: (params: object) => void }) => {
      options.navigate({ decorateUrl });
      return { error: null };
    },
  });

beforeEach(() => {
  vi.stubGlobal("location", { href: "http://localhost/login" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("finalizeSignIn", () => {
  it("ログインが完了していれば、セッションを有効にする", async () => {
    const finalize = vi.fn(async () => ({ error: null }));

    expect(await finalizeSignIn(createSignIn({ status: "complete", finalize }))).toBeNull();
    expect(finalize).toHaveBeenCalledOnce();
  });

  it("セッションを有効にできなければ、そのエラーを返す", async () => {
    const error = new Error("network");
    const signIn = createSignIn({ status: "complete", finalize: async () => ({ error }) });

    expect(await finalizeSignIn(signIn)).toBe(error);
  });

  it("ログインが完了していなければ、セッションを有効にせず、状態を含むエラーを返して記録する", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const finalize = vi.fn();

    const error = await finalizeSignIn(createSignIn({ status: "needs_second_factor", finalize }));

    expect(error).toEqual(new Error("未対応のログイン状態です: needs_second_factor"));
    expect(console.error).toHaveBeenCalledExactlyOnceWith(error);
    expect(finalize).not.toHaveBeenCalled();
  });

  it("Clerk が外部の URL を返したら、その URL のホームへ移動する", async () => {
    await finalizeSignIn(createNavigatingSignIn((url) => `https://example.com${url}`));

    expect(window.location.href).toBe("https://example.com/");
  });

  it("Clerk がアプリ内の URL を返したら、移動しない", async () => {
    await finalizeSignIn(createNavigatingSignIn((url) => url));

    expect(window.location.href).toBe("http://localhost/login");
  });
});
