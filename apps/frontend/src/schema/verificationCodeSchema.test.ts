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

  it.each([
    ["5 桁", "12345"],
    ["7 桁", "1234567"],
    ["英字を含む 6 文字", "12345a"],
    ["前後に空白がある 6 桁", " 123456 "],
    ["全角数字の 6 桁", "１２３４５６"],
  ])("%sなら、6 桁の数字を求める", (_, code) => {
    expect(messagesOf({ code })).toEqual(["確認コードは 6 桁の数字で入力してください。"]);
  });
});
