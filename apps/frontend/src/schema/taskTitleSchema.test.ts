import * as v from "valibot";
import { taskTitleSchema } from "./taskTitleSchema.ts";

describe("taskTitleSchema", () => {
  it.each(["", " ", "　"])("タスク名が「%s」なら入力を求める", (title) => {
    const result = v.safeParse(taskTitleSchema, { title });
    expect(result.issues?.map((issue) => issue.message)).toEqual(["タスク名を入力してください。"]);
  });

  it("前後の空白を除いて 200 文字までは受け付け、超えたら短くするよう求める", () => {
    expect(v.parse(taskTitleSchema, { title: ` ${"あ".repeat(200)} ` }).title).toHaveLength(200);
    const result = v.safeParse(taskTitleSchema, { title: "あ".repeat(201) });
    expect(result.issues?.map((issue) => issue.message)).toEqual([
      "タスク名は 200 文字以内で入力してください。",
    ]);
  });

  it("前後の空白は取り除く", () => {
    expect(v.parse(taskTitleSchema, { title: " ログイン 画面　" })).toEqual({
      title: "ログイン 画面",
    });
  });
});
