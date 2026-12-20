import * as v from "valibot";
import { verificationCodeSchema } from "./verificationCodeSchema.ts";

const messagesOf = (input: unknown) => {
  const result = v.safeParse(verificationCodeSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("verificationCodeSchema", () => {
  it("6 桁の数字なら通る", () => {
    expect(messagesOf({ code: "424242" })).toEqual([]);
  });

  it("空なら入力を求める", () => {
    expect(messagesOf({ code: "" })[0]).toBe("確認コードを入力してください。");
  });

  it("6 桁でなければ桁数を求める", () => {
    expect(messagesOf({ code: "12345" })).toEqual(["確認コードは 6 桁の数字で入力してください。"]);
  });

  it("7 桁以上なら切り詰めずに桁数を求める", () => {
    expect(messagesOf({ code: "1234567" })).toEqual([
      "確認コードは 6 桁の数字で入力してください。",
    ]);
  });

  it.each(["12345a", "123-456", " 123456 ", "１２３４５６"])(
    "%s のように半角数字以外を含むなら形式を求める",
    (code) => {
      expect(messagesOf({ code })).toEqual(["確認コードは 6 桁の数字で入力してください。"]);
    },
  );
});
