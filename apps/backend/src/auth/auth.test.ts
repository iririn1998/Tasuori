import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { DAY, HOUR, MINUTE } from "../lib/clock.ts";
import {
  type ApiTestContext,
  createApiTestContext,
  createWorkspace,
  signUpVerified,
  uniqueEmail,
} from "../test/harness.ts";

// アカウント /api/auth（仕様書 05 アカウント / 09 認証・整合性の確認）

let ctx: ApiTestContext;

beforeEach(async () => {
  ctx = await createApiTestContext();
});

afterEach(async () => {
  await ctx.background.drain();
  await ctx.close();
});

const PNG_1x1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("GET /api/health", () => {
  it("returns ok", async () => {
    const res = await ctx.browser().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("新規登録とメール確認", () => {
  it("登録すると確認待ちでログインし、確認メールの URL で確認を完了できる", async () => {
    const browser = ctx.browser();
    const email = uniqueEmail();
    const signup = await browser.post("/api/auth/signup", {
      email,
      password: "password123",
      displayName: "田中",
    });
    expect(signup.status).toBe(201);
    expect(signup.body.user).toMatchObject({
      email,
      displayName: "田中",
      emailVerified: false,
      avatarImage: null,
    });
    expect(signup.body.workspace).toBeNull();
    expect(signup.headers.get("set-cookie")).toMatch(
      /tasuori_session=.*HttpOnly.*Secure|Secure.*HttpOnly/i,
    );

    // 確認前はチームを使えない
    expect((await browser.get("/api/workspaces")).status).toBe(403);

    await ctx.background.drain();
    expect(ctx.mailer.sent).toHaveLength(1);
    const token = ctx.mailer.lastToken(email);
    expect((await browser.post("/api/auth/verify-email", { token })).status).toBe(204);
    expect((await browser.get("/api/auth/me")).body.user.emailVerified).toBe(true);
    expect((await browser.get("/api/workspaces")).status).toBe(200);

    // 確認 URL は 1 回限り
    const reuse = await browser.post("/api/auth/verify-email", { token });
    expect(reuse.status).toBe(400);
    expect(reuse.body.error.code).toBe("INVALID_TOKEN");
  });

  it("メールは小文字に統一して重複登録を防ぐ", async () => {
    const browser = ctx.browser();
    const first = await browser.post("/api/auth/signup", {
      email: "  Taro@Example.COM ",
      password: "password123",
      displayName: "太郎",
    });
    expect(first.status).toBe(201);
    expect(first.body.user.email).toBe("taro@example.com");

    const duplicate = await ctx.browser().post("/api/auth/signup", {
      email: "taro@example.com",
      password: "password123",
      displayName: "別人",
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("8 文字未満のパスワードや空の表示名は登録できない", async () => {
    const res = await ctx.browser().post("/api/auth/signup", {
      email: uniqueEmail(),
      password: "short",
      displayName: "  ",
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(res.body.error.issues.map((issue: { path: string }) => issue.path).sort()).toEqual([
      "displayName",
      "password",
    ]);
  });

  it("確認 URL は 24 時間で無効になる", async () => {
    const browser = ctx.browser();
    const email = uniqueEmail();
    await browser.post("/api/auth/signup", { email, password: "password123", displayName: "佐藤" });
    await ctx.background.drain();
    ctx.clock.advance(DAY + MINUTE);
    const res = await browser.post("/api/auth/verify-email", {
      token: ctx.mailer.lastToken(email),
    });
    expect(res.status).toBe(400);
  });

  it("確認メールを再送すると、古い URL は使えなくなる", async () => {
    const browser = ctx.browser();
    const email = uniqueEmail();
    await browser.post("/api/auth/signup", { email, password: "password123", displayName: "鈴木" });
    await ctx.background.drain();
    const oldToken = ctx.mailer.lastToken(email);

    expect((await browser.post("/api/auth/verify-email/resend")).status).toBe(204);
    const newToken = ctx.mailer.lastToken(email);
    expect(newToken).not.toBe(oldToken);
    expect((await browser.post("/api/auth/verify-email", { token: oldToken })).status).toBe(400);
    expect((await browser.post("/api/auth/verify-email", { token: newToken })).status).toBe(204);

    const again = await browser.post("/api/auth/verify-email/resend");
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("EMAIL_ALREADY_VERIFIED");
  });

  it("確認メールの再送には回数制限がある", async () => {
    const browser = ctx.browser();
    await browser.post("/api/auth/signup", {
      email: uniqueEmail(),
      password: "password123",
      displayName: "高橋",
    });
    for (let i = 0; i < 5; i++) {
      expect((await browser.post("/api/auth/verify-email/resend")).status).toBe(204);
    }
    const limited = await browser.post("/api/auth/verify-email/resend");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });
});

describe("ログインとログアウト", () => {
  it("メールとパスワードでログインし、ログアウトするとセッションが失効する", async () => {
    const { email, password } = await signUpVerified(ctx);
    const browser = ctx.browser();
    const login = await browser.post("/api/auth/login", { email: email.toUpperCase(), password });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe(email);
    expect((await browser.get("/api/auth/me")).status).toBe(200);

    const sessionCookie = browser.cookieHeader;
    expect((await browser.post("/api/auth/logout")).status).toBe(204);
    expect(browser.cookies.size).toBe(0);
    expect(ctx.sync.calls.some((call) => call.type === "revokeSessions")).toBe(true);

    // 失効した Cookie を送っても認証されない
    const stale = await ctx.app.request("/api/auth/me", { headers: { Cookie: sessionCookie } });
    expect(stale.status).toBe(401);
  });

  it("誤ったパスワードと未登録のメールは同じエラーになる", async () => {
    const { email } = await signUpVerified(ctx);
    const wrong = await ctx
      .browser()
      .post("/api/auth/login", { email, password: "wrong-password" });
    const unknown = await ctx
      .browser()
      .post("/api/auth/login", { email: uniqueEmail(), password: "password123" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it("ログインには回数制限がある", async () => {
    const { email } = await signUpVerified(ctx);
    for (let i = 0; i < 10; i++) {
      expect(
        (await ctx.browser().post("/api/auth/login", { email, password: "wrong-password" })).status,
      ).toBe(401);
    }
    const limited = await ctx.browser().post("/api/auth/login", { email, password: "password123" });
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe("RATE_LIMITED");

    ctx.clock.advance(15 * MINUTE);
    expect(
      (await ctx.browser().post("/api/auth/login", { email, password: "password123" })).status,
    ).toBe(200);
  });

  it("未ログインでは本人情報を取得できない", async () => {
    const res = await ctx.browser().get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });
});

describe("パスワード再設定", () => {
  it("登録の有無が分からない応答を返す", async () => {
    const { email } = await signUpVerified(ctx);
    const sentBefore = ctx.mailer.sent.length;
    const known = await ctx.browser().post("/api/auth/password-reset/request", { email });
    const unknown = await ctx
      .browser()
      .post("/api/auth/password-reset/request", { email: uniqueEmail() });
    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(known.body).toEqual(unknown.body);
    await ctx.background.drain();
    expect(ctx.mailer.sent.length).toBe(sentBefore + 1);
    expect(ctx.mailer.sent.at(-1)!.to).toBe(email);
  });

  it("再設定すると既存のセッションを失効させ、新しいパスワードでログインできる", async () => {
    const { email, browser } = await signUpVerified(ctx);
    await ctx.browser().post("/api/auth/password-reset/request", { email });
    await ctx.background.drain();
    const token = ctx.mailer.lastToken(email);

    const confirm = await ctx
      .browser()
      .post("/api/auth/password-reset/confirm", { token, password: "new-password" });
    expect(confirm.status).toBe(204);
    expect((await browser.get("/api/auth/me")).status).toBe(401);
    expect(ctx.sync.calls.some((call) => call.type === "revokeSessions")).toBe(true);

    expect(
      (await ctx.browser().post("/api/auth/login", { email, password: "password123" })).status,
    ).toBe(401);
    expect(
      (await ctx.browser().post("/api/auth/login", { email, password: "new-password" })).status,
    ).toBe(200);

    // 再設定 URL は 1 回限り
    const reuse = await ctx
      .browser()
      .post("/api/auth/password-reset/confirm", { token, password: "another-pass" });
    expect(reuse.status).toBe(400);
  });

  it("再設定 URL は 1 時間で無効になる", async () => {
    const { email } = await signUpVerified(ctx);
    await ctx.browser().post("/api/auth/password-reset/request", { email });
    await ctx.background.drain();
    ctx.clock.advance(HOUR + MINUTE);
    const res = await ctx.browser().post("/api/auth/password-reset/confirm", {
      token: ctx.mailer.lastToken(email),
      password: "new-password",
    });
    expect(res.status).toBe(400);
  });
});

describe("プロフィールとパスワードの変更", () => {
  it("表示名・色・アバター画像を変更できる", async () => {
    const { browser } = await signUpVerified(ctx);
    const res = await browser.patch("/api/auth/profile", {
      displayName: "新しい名前",
      avatarColor: "#123ABC",
      avatarImage: PNG_1x1,
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      displayName: "新しい名前",
      avatarColor: "#123ABC",
      avatarImage: PNG_1x1,
    });

    const cleared = await browser.patch("/api/auth/profile", { avatarImage: null });
    expect(cleared.body.user.avatarImage).toBeNull();
  });

  it("形式と中身が一致しない画像は受け付けない", async () => {
    const { browser } = await signUpVerified(ctx);
    const fake = `data:image/png;base64,${Buffer.from("<svg onload=alert(1)>").toString("base64")}`;
    const res = await browser.patch("/api/auth/profile", { avatarImage: fake });
    expect(res.status).toBe(400);
  });

  it("パスワードを変更すると、この端末以外のセッションは失効する", async () => {
    const { email, password, browser } = await signUpVerified(ctx);
    const other = ctx.browser();
    await other.post("/api/auth/login", { email, password });

    const wrong = await browser.patch("/api/auth/password", {
      currentPassword: "nope",
      newPassword: "new-password",
    });
    expect(wrong.status).toBe(400);

    const res = await browser.patch("/api/auth/password", {
      currentPassword: password,
      newPassword: "new-password",
    });
    expect(res.status).toBe(204);
    expect((await browser.get("/api/auth/me")).status).toBe(200);
    expect((await other.get("/api/auth/me")).status).toBe(401);
  });
});

describe("CSRF 対策", () => {
  it("別オリジンからの更新操作を拒否する", async () => {
    const { browser } = await signUpVerified(ctx);
    const res = await browser.request("POST", "/api/auth/logout", undefined, {
      Origin: "https://evil.example",
    });
    expect(res.status).toBe(403);
    expect((await browser.get("/api/auth/me")).status).toBe(200);
  });

  it("フォーム形式の本文は同じオリジンからでも受け付けない", async () => {
    const { browser } = await signUpVerified(ctx);
    const crossSite = await browser.request("POST", "/api/workspaces", "name=x&prefix=AB", {
      "Content-Type": "application/x-www-form-urlencoded",
      Origin: "https://evil.example",
    });
    expect(crossSite.status).toBe(403);
    const sameSite = await browser.request(
      "POST",
      "/api/workspaces",
      '{"name":"x","prefix":"AB"}',
      {
        "Content-Type": "text/plain",
      },
    );
    expect(sameSite.status).toBe(415);
    expect((await browser.get("/api/workspaces")).body.workspaces).toEqual([]);
  });

  it("確認済みの利用者はチームを作成できる", async () => {
    const { browser } = await signUpVerified(ctx);
    const workspace = await createWorkspace(browser);
    expect(workspace.prefix).toBe("TSK");
  });
});
