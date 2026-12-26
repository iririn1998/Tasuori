import * as v from "valibot";
import { teamSchema } from "./teamSchema.ts";

const valid = { name: "制作チーム", idPrefix: "TSK" };

const messagesOf = (input: Partial<typeof valid>) => {
  const result = v.safeParse(teamSchema, { ...valid, ...input });
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("teamSchema", () => {
  it("チーム名と ID の接頭辞の前後の空白を取り除き、接頭辞は大文字にする", () => {
    expect(v.parse(teamSchema, { name: " 制作 チーム　", idPrefix: " tsk " })).toEqual({
      name: "制作 チーム",
      idPrefix: "TSK",
    });
  });

  it.each(["", " ", "　"])("チーム名が「%s」なら入力を求める", (name) => {
    expect(messagesOf({ name })).toEqual(["チーム名を入力してください。"]);
  });

  it("チーム名は 50 文字までは通り、51 文字以上なら 50 文字以内を求める", () => {
    expect(messagesOf({ name: "あ".repeat(50) })).toEqual([]);
    expect(messagesOf({ name: "あ".repeat(51) })).toEqual([
      "チーム名は 50 文字以内で入力してください。",
    ]);
  });

  it.each(["", " "])("ID の接頭辞が「%s」なら入力を求める", (idPrefix) => {
    expect(messagesOf({ idPrefix })[0]).toBe("ID の接頭辞を入力してください。");
  });

  it.each(["AB", "ABCDE"])("ID の接頭辞は英字 2〜5 文字なら通る（%s）", (idPrefix) => {
    expect(messagesOf({ idPrefix })).toEqual([]);
  });

  it.each(["A", "ABCDEF", "T1", "TS-K", "ＴＳＫ"])(
    "ID の接頭辞が「%s」なら、英字 2〜5 文字を求める",
    (idPrefix) => {
      expect(messagesOf({ idPrefix })).toEqual(["ID の接頭辞は英字 2〜5 文字で入力してください。"]);
    },
  );
});
