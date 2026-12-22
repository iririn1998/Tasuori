import * as v from "valibot";
import { newPasswordSchema } from "./newPasswordSchema.ts";

const messagesOf = (input: unknown) => {
  const result = v.safeParse(newPasswordSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("newPasswordSchema", () => {
  it("8 文字以上なら通る", () => {
    expect(messagesOf({ password: "12345678" })).toEqual([]);
  });

  it("空なら入力を求める", () => {
    expect(messagesOf({ password: "" })[0]).toBe("パスワードを入力してください。");
  });

  it("8 文字未満なら文字数を求める", () => {
    expect(messagesOf({ password: "1234567" })).toEqual([
      "パスワードは 8 文字以上で入力してください。",
    ]);
  });
});
