import { describe, expect, it } from "vitest";
import { readConfig } from "./config.ts";

const env = {
  CLERK_SECRET_KEY: "sk_test_dummy",
  CLERK_PUBLISHABLE_KEY: "pk_test_dummy",
  DATABASE_URL: "postgres://localhost:5432/tasuori",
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
    });
  });

  it("PORT と APP_ORIGIN がなければ、ローカル開発用の値を使う", () => {
    expect(readConfig(env)).toMatchObject({ port: 3000, appOrigin: "http://localhost:5173" });
  });

  it("CLERK_JWT_KEY がなければ、指定しない", () => {
    expect(readConfig(env).clerk.jwtKey).toBeUndefined();
  });

  it.each(["CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY", "DATABASE_URL"])(
    "%s がなければ、例外を投げる",
    (name) => {
      expect(() => readConfig({ ...env, [name]: "" })).toThrow(`${name} が設定されていません`);
    },
  );
});
