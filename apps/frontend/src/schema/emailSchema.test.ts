import * as v from "valibot";
import { emailSchema } from "./emailSchema.ts";

const messagesOf = (input: unknown) => {
  const result = v.safeParse(emailSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("emailSchema", () => {
  it("メールアドレスの形式なら通る", () => {
    expect(messagesOf({ email: "user@example.com" })).toEqual([]);
  });

  it("空なら入力を求める", () => {
    expect(messagesOf({ email: "" })[0]).toBe("メールアドレスを入力してください。");
  });

  it("メールアドレスの形式でなければ形式を求める", () => {
    expect(messagesOf({ email: "user" })).toEqual(["メールアドレスの形式で入力してください。"]);
  });
});
