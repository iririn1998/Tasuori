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

  it("空なら、メールアドレスとパスワードそれぞれの入力を求める", () => {
    expect(messagesOf({ email: "", password: "" })).toEqual(
      expect.arrayContaining([
        "メールアドレスを入力してください。",
        "パスワードを入力してください。",
      ]),
    );
  });
});
