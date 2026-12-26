import { drizzle } from "drizzle-orm/postgres-js";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "./testing/app.ts";
import { createSessionToken } from "./testing/session.ts";

const app = createTestApp(drizzle.mock());

const requestMe = (target: typeof app, origin: string) =>
  target.request("/api/me", {
    headers: { Authorization: `Bearer ${createSessionToken("user_123", origin)}` },
  });

describe("GET /api/health", () => {
  it("認証情報がなくても ok を返す", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});

describe("GET /api/me", () => {
  it("ログインしていなければ、401 を返す", async () => {
    const res = await app.request("/api/me");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("ログインしていれば、ユーザー ID を返す", async () => {
    const res = await requestMe(app, "http://localhost:5173");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: "user_123" });
  });

  it("別のオリジンに発行されたトークンなら、401 を返す", async () => {
    const res = await requestMe(app, "https://example.com");

    expect(res.status).toBe(401);
  });

  it("appOrigin に渡したオリジンに発行されたトークンだけを受け付ける", async () => {
    const configuredApp = createTestApp(drizzle.mock(), { appOrigin: "https://example.com" });

    expect((await requestMe(configuredApp, "https://example.com")).status).toBe(200);
    expect((await requestMe(configuredApp, "http://localhost:5173")).status).toBe(401);
  });
});

describe("エラーの応答", () => {
  const headers = { Authorization: `Bearer ${createSessionToken("user_123")}` };

  it("存在しないパスなら、JSON で 404 を返す", async () => {
    const res = await app.request("/api/unknown", { headers });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
  });

  it("本文の JSON が壊れていたら、入力を返さずに JSON で 400 を返す", async () => {
    const res = await app.request("/api/workspaces", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: '{"name": "taro@example.com"',
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Bad Request" });
  });

  it("予期しないエラーなら、ログに出して JSON で 500 を返す", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await app.request("/api/workspaces", { headers });

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Internal Server Error" });
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });
});
