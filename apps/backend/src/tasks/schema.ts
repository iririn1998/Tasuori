import { generateKeyBetween } from "fractional-indexing";
import * as v from "valibot";
import { TASK_PRIORITIES, TASK_STATUSES } from "../db/schema.ts";
import { uuidSchema } from "../validation.ts";

export const MAX_TASK_DEPTH = 3;

const titleSchema = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(200));

const estimateSchema = v.union([
  v.literal(0.5),
  v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(999)),
]);

// 2026-02-31 のように、形は正しくても存在しない日付は受け付けない
const dueDateSchema = v.pipe(
  v.string(),
  v.isoDate(),
  v.check((dueDate) => new Date(dueDate).toISOString().startsWith(dueDate)),
);

const timestampSchema = v.pipe(
  v.string(),
  v.isoTimestamp(),
  v.transform((timestamp) => new Date(timestamp)),
);

const isValidSortKey = (sortKey: string) => {
  try {
    generateKeyBetween(sortKey, null);
    return true;
  } catch {
    return false;
  }
};

// 新しいタスクの値は最後の値から作るので、壊れた値が 1 件入ると、チームの誰もタスクを作れなくなる
const sortKeySchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(1000), v.check(isValidSortKey));

export const taskCreationSchema = v.object({
  id: uuidSchema,
  title: titleSchema,
  parentTaskId: v.nullable(uuidSchema),
  sortKey: sortKeySchema,
  createdAt: timestampSchema,
});

export const taskUpdateSchema = v.pipe(
  v.object({
    title: v.optional(titleSchema),
    status: v.optional(v.picklist(TASK_STATUSES)),
    priority: v.optional(v.picklist(TASK_PRIORITIES)),
    assigneeId: v.optional(v.nullable(v.pipe(v.string(), v.nonEmpty()))),
    dueDate: v.optional(v.nullable(dueDateSchema)),
    estimate: v.optional(v.nullable(estimateSchema)),
    updatedAt: timestampSchema,
  }),
  v.check((input) => Object.keys(input).some((key) => key !== "updatedAt")),
);
