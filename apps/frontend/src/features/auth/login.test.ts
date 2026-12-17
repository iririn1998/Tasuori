import { login } from "./login.ts";

const credentials = { email: "user@example.com", password: "password123" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("login", () => {
  it("POST /api/auth/login にメールアドレスとパスワードを送る", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await login(credentials);

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
  });

  it("成功したら ok を返す", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    expect(await login(credentials)).toEqual({ ok: true });
  });

  it("401 ならメールアドレスかパスワードが違うと伝える", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    expect(await login(credentials)).toEqual({
      ok: false,
      message: "メールアドレスまたはパスワードが正しくありません。",
    });
  });

  it("そのほかのエラーなら時間をおくよう伝える", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));

    expect(await login(credentials)).toEqual({
      ok: false,
      message: "ログインできませんでした。時間をおいて、もう一度お試しください。",
    });
  });

  it("通信できなければ通信環境を確認するよう伝える", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    expect(await login(credentials)).toEqual({
      ok: false,
      message: "サーバーに接続できませんでした。通信環境を確認して、もう一度お試しください。",
    });
  });
});
