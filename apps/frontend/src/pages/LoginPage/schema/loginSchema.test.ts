import * as v from "valibot";
import { loginSchema } from "./loginSchema.ts";

const messagesOf = (input: unknown) => {
  const result = v.safeParse(loginSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("loginSchema", () => {
  it("メールアドレスとパスワードが入力されていれば、パスワードが短くても通る", () => {
    expect(messagesOf({ email: "user@example.com", password: "1" })).toEqual([]);
  });

  it("空なら、メールアドレスとパスワードそれぞれの入力を求める", () => {
    expect(messagesOf({ email: "", password: "" })).toEqual(
      expect.arrayContaining([
        "メールアドレスを入力してください。",
        "パスワードを入力してください。",
      ]),
    );
  });
});
