import * as v from "valibot";
import { signupSchema } from "./signupSchema.ts";

const validValues = { nickname: "たすおり", email: "user@example.com", password: "12345678" };

const messagesOf = (input: Partial<typeof validValues>) => {
  const result = v.safeParse(signupSchema, { ...validValues, ...input });
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("signupSchema", () => {
  it("ユーザー名とメールアドレスと 8 文字以上のパスワードが入力されていれば通る", () => {
    expect(messagesOf({})).toEqual([]);
  });

  it.each(["", " ", "　"])("ユーザー名が「%s」なら入力を求める", (nickname) => {
    expect(messagesOf({ nickname })).toEqual(["ユーザー名を入力してください。"]);
  });

  it("ユーザー名の前後の空白は取り除く", () => {
    expect(v.parse(signupSchema, { ...validValues, nickname: " たす おり　" }).nickname).toBe(
      "たす おり",
    );
  });

  it("ユーザー名は 50 文字まで通る", () => {
    expect(messagesOf({ nickname: "あ".repeat(50) })).toEqual([]);
    expect(messagesOf({ nickname: "あ".repeat(51) })).toEqual([
      "ユーザー名は 50 文字以内で入力してください。",
    ]);
  });

  it("メールアドレスが空なら入力を求める", () => {
    expect(messagesOf({ email: "" })[0]).toBe("メールアドレスを入力してください。");
  });

  it("メールアドレスの形式でなければ形式を求める", () => {
    expect(messagesOf({ email: "user" })).toEqual(["メールアドレスの形式で入力してください。"]);
  });

  it("パスワードが空なら入力を求める", () => {
    expect(messagesOf({ password: "" })[0]).toBe("パスワードを入力してください。");
  });

  it("パスワードが 8 文字未満なら文字数を求める", () => {
    expect(messagesOf({ password: "1234567" })).toEqual([
      "パスワードは 8 文字以上で入力してください。",
    ]);
  });
});
