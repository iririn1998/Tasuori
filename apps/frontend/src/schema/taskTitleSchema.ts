import * as v from "valibot";

const TASK_TITLE_MAX_LENGTH = 200;

export const taskTitleSchema = v.object({
  title: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("タスク名を入力してください。"),
    v.maxLength(
      TASK_TITLE_MAX_LENGTH,
      `タスク名は ${TASK_TITLE_MAX_LENGTH} 文字以内で入力してください。`,
    ),
  ),
});
