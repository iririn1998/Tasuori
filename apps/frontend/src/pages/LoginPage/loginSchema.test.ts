import * as v from "valibot";
import { loginSchema } from "./loginSchema.ts";

const messagesOf = (input: unknown) => {
  const result = v.safeParse(loginSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("loginSchema", () => {
  it("メールアドレスとパスワードが入力されていれば通る", () => {
    expect(messagesOf({ email: "user@example.com", password: "password123" })).toEqual([]);
  });

  it("メールアドレスが空なら入力を求める", () => {
    expect(messagesOf({ email: "", password: "password123" })[0]).toBe(
      "メールアドレスを入力してください。",
    );
  });

  it("メールアドレスの形式でなければ形式を求める", () => {
    expect(messagesOf({ email: "user", password: "password123" })).toEqual([
      "メールアドレスの形式で入力してください。",
    ]);
  });

  it("パスワードが空なら入力を求める", () => {
    expect(messagesOf({ email: "user@example.com", password: "" })).toEqual([
      "パスワードを入力してください。",
    ]);
  });
});
