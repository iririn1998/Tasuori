import * as v from "valibot";

export const taskTitleSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.nonEmpty("タスク名を入力してください。")),
});
