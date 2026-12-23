import * as v from "valibot";
import { nicknameSchema } from "./nicknameSchema.ts";

const messagesOf = (input: unknown) => {
  const result = v.safeParse(nicknameSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("nicknameSchema", () => {
  it.each(["", " ", "　"])("ユーザー名が「%s」なら入力を求める", (nickname) => {
    expect(messagesOf({ nickname })).toEqual(["ユーザー名を入力してください。"]);
  });

  it("前後の空白は取り除く", () => {
    expect(v.parse(nicknameSchema, { nickname: " たす おり　" })).toEqual({
      nickname: "たす おり",
    });
  });

  it("50 文字までは通り、51 文字以上なら 50 文字以内を求める", () => {
    expect(messagesOf({ nickname: "あ".repeat(50) })).toEqual([]);
    expect(messagesOf({ nickname: "あ".repeat(51) })).toEqual([
      "ユーザー名は 50 文字以内で入力してください。",
    ]);
  });
});
