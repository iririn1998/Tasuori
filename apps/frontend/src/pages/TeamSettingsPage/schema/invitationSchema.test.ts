import * as v from "valibot";
import { invitationSchema } from "./invitationSchema.ts";

const messagesOf = (email: string) => {
  const result = v.safeParse(invitationSchema, { email });
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

const emailOfLength = (length: number) => `user@${"a".repeat(length - 9)}.com`;

describe("invitationSchema", () => {
  it("前後の空白を除く", () => {
    expect(v.parse(invitationSchema, { email: " user@example.com " })).toEqual({
      email: "user@example.com",
    });
  });

  it("空白だけなら入力を求める", () => {
    expect(messagesOf("  ")[0]).toBe("メールアドレスを入力してください。");
  });

  it("メールアドレスの形式でなければ形式を求める", () => {
    expect(messagesOf("user")).toEqual(["メールアドレスの形式で入力してください。"]);
  });

  it("254 文字まで通す", () => {
    expect(messagesOf(emailOfLength(254))).toEqual([]);
    expect(messagesOf(emailOfLength(255))).toEqual([
      "メールアドレスは 254 文字以内で入力してください。",
    ]);
  });
});
