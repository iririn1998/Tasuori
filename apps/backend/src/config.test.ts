import { describe, expect, it } from "vitest";
import { readConfig } from "./config.ts";

const env = {
  CLERK_SECRET_KEY: "sk_test_dummy",
  CLERK_PUBLISHABLE_KEY: "pk_test_dummy",
  DATABASE_URL: "postgres://localhost:5432/tasuori",
  INVITATION_EMAIL_HMAC_KEY: Buffer.alloc(32, 1).toString("base64"),
};

describe("readConfig", () => {
  it("環境変数の値を返す", () => {
    expect(
      readConfig({
        ...env,
        PORT: "4000",
        APP_ORIGIN: "https://example.com",
        CLERK_JWT_KEY: "jwt-key",
      }),
    ).toEqual({
      port: 4000,
      appOrigin: "https://example.com",
      databaseUrl: "postgres://localhost:5432/tasuori",
      clerk: {
        secretKey: "sk_test_dummy",
        publishableKey: "pk_test_dummy",
        jwtKey: "jwt-key",
      },
      invitationEmailKey: Buffer.alloc(32, 1),
    });
  });

  it("PORT と APP_ORIGIN がなければ、ローカル開発用の値を使う", () => {
    expect(readConfig(env)).toMatchObject({ port: 3000, appOrigin: "http://localhost:5173" });
  });

  it("CLERK_JWT_KEY がなければ、指定しない", () => {
    expect(readConfig(env).clerk.jwtKey).toBeUndefined();
  });

  it.each([
    "CLERK_SECRET_KEY",
    "CLERK_PUBLISHABLE_KEY",
    "DATABASE_URL",
    "INVITATION_EMAIL_HMAC_KEY",
  ])("%s がなければ、例外を投げる", (name) => {
    expect(() => readConfig({ ...env, [name]: "" })).toThrow(`${name} が設定されていません`);
  });

  it.each(["not base64!".repeat(4), `!${Buffer.alloc(32, 1).toString("base64")}`])(
    "INVITATION_EMAIL_HMAC_KEY が Base64 でなければ、値を出さずに例外を投げる",
    (value) => {
      expect(() => readConfig({ ...env, INVITATION_EMAIL_HMAC_KEY: value })).toThrow(
        new Error("INVITATION_EMAIL_HMAC_KEY は Base64 で設定してください"),
      );
    },
  );

  it("INVITATION_EMAIL_HMAC_KEY が 32 バイトに足りなければ、例外を投げる", () => {
    const value = Buffer.alloc(31, 1).toString("base64");

    expect(() => readConfig({ ...env, INVITATION_EMAIL_HMAC_KEY: value })).toThrow(
      new Error("INVITATION_EMAIL_HMAC_KEY は 32 バイト以上にしてください"),
    );
  });
});
