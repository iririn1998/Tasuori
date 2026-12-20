import { getAuth } from "@clerk/hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "./app.ts";

vi.mock("@clerk/hono", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@clerk/hono")>();
  return { ...actual, getAuth: vi.fn(actual.getAuth) };
});

describe("GET /api/health", () => {
  it("returns ok", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});

describe("GET /api/me", () => {
  beforeEach(() => {
    vi.stubEnv("CLERK_SECRET_KEY", "sk_test_dummy");
    vi.stubEnv("CLERK_PUBLISHABLE_KEY", `pk_test_${btoa("example.clerk.accounts.dev$")}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 401 without a session", async () => {
    const res = await app.request("/api/me");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns the user id with a session", async () => {
    vi.mocked(getAuth).mockReturnValueOnce({ userId: "user_123" } as ReturnType<typeof getAuth>);

    const res = await app.request("/api/me");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: "user_123" });
  });
});
