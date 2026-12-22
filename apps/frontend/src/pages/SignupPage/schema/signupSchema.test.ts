import * as v from "valibot";
import { signupSchema } from "./signupSchema.ts";

const messagesOf = (input: unknown) => {
  const result = v.safeParse(signupSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("signupSchema", () => {
  it("メールアドレスと 8 文字以上のパスワードが入力されていれば通る", () => {
    expect(messagesOf({ email: "user@example.com", password: "12345678" })).toEqual([]);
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
    expect(messagesOf({ email: "user@example.com", password: "" })[0]).toBe(
      "パスワードを入力してください。",
    );
  });

  it("パスワードが 8 文字未満なら文字数を求める", () => {
    expect(messagesOf({ email: "user@example.com", password: "1234567" })).toEqual([
      "パスワードは 8 文字以上で入力してください。",
    ]);
  });
});
