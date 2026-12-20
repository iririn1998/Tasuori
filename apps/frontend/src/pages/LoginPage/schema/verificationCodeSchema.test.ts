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

  it("数字以外を除いて 6 桁に満たなければ桁数を求める", () => {
    expect(messagesOf({ code: "12345a" })).toEqual(["確認コードは 6 桁の数字で入力してください。"]);
  });

  it("7 桁以上なら切り詰めずに桁数を求める", () => {
    expect(messagesOf({ code: "1234567" })).toEqual([
      "確認コードは 6 桁の数字で入力してください。",
    ]);
  });

  it.each(["123-456", " 123456 ", "１２３４５６"])("%s は半角数字だけにそろえて通す", (code) => {
    expect(v.parse(verificationCodeSchema, { code })).toEqual({ code: "123456" });
  });
});
