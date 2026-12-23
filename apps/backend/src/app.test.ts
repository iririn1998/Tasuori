import { createSign, generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "./app.ts";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

// Clerk がセッショントークンを見分けるために使う JWT のヘッダー
const SESSION_TOKEN_CATEGORY = "cl_B7d4PD111AAA";

const createSessionToken = (origin: string) => {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", typ: "JWT", kid: "ins_test", cat: SESSION_TOKEN_CATEGORY });
  const payload = encode({
    sub: "user_123",
    sid: "sess_123",
    azp: origin,
    iss: "https://example.clerk.accounts.dev",
    iat: now,
    nbf: now,
    exp: now + 60,
  });
  const signature = createSign("RSA-SHA256")
    .update(`${header}.${payload}`)
    .sign(privateKey, "base64url");
  return `${header}.${payload}.${signature}`;
};

const requestMe = (target: typeof app, origin: string) =>
  target.request("/api/me", { headers: { Authorization: `Bearer ${createSessionToken(origin)}` } });

describe("GET /api/health", () => {
  it("認証情報がなくても ok を返す", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});

describe("GET /api/me", () => {
  beforeEach(() => {
    vi.stubEnv("CLERK_SECRET_KEY", "sk_test_dummy");
    vi.stubEnv("CLERK_PUBLISHABLE_KEY", `pk_test_${btoa("example.clerk.accounts.dev$")}`);
    vi.stubEnv("CLERK_JWT_KEY", publicKey);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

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

  it("APP_ORIGIN を設定したら、そのオリジンに発行されたトークンだけを受け付ける", async () => {
    vi.stubEnv("APP_ORIGIN", "https://example.com");
    vi.resetModules();
    const { app: configuredApp } = await import("./app.ts");

    expect((await requestMe(configuredApp, "https://example.com")).status).toBe(200);
    expect((await requestMe(configuredApp, "http://localhost:5173")).status).toBe(401);
  });
});
