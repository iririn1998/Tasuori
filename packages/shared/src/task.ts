import { z } from "zod";

// タスクの値の型と入力ルール（仕様書 02 一覧と詳細の表示項目 / 07 タスクの内部データ）

/** タスクの状態 */
export const TASK_STATUSES = ["backlog", "todo", "in_progress", "done", "canceled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** タスクの優先度 */
export const TASK_PRIORITIES = ["urgent", "high", "medium", "low", "none"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/** 親・子・孫の 3 階層まで（仕様書 03 最大3階層のルール） */
export const MAX_TASK_DEPTH = 3;

export const TASK_TITLE_MAX_LENGTH = 500;
export const TAG_NAME_MAX_LENGTH = 50;

/** タスク名。空白だけの値は不可。 */
export const taskTitleSchema = z
  .string()
  .max(TASK_TITLE_MAX_LENGTH)
  .refine((value) => value.trim().length > 0, { message: "タスク名を入力してください" });

/** 工数（人日）。0.5 または 1 以上の整数。 */
export const isValidEstimate = (value: number): boolean =>
  value === 0.5 || (Number.isSafeInteger(value) && value >= 1);

export const estimateSchema = z
  .number()
  .refine(isValidEstimate, { message: "工数は 0.5 または 1 以上の整数で指定してください" });

/** 期限。時刻を持たない YYYY-MM-DD 形式の日付。 */
export const dueDateSchema = z.iso.date();

/** 日時（ISO 8601）。createdAt / updatedAt / savedAt / deletedAt に使う。 */
export const isoDateTimeSchema = z.iso.datetime({ offset: true });

/**
 * UUID。大文字・小文字のどちらの表記も受け付け、小文字（PostgreSQL が返す表記）にそろえて返す。
 * ID の比較・キーの検索は、この小文字の表記どうしで行う。
 */
export const uuidSchema = z.uuid().transform((value) => value.toLowerCase());

/** 小文字の正規の表記の UUID か。同期文書名と、文書内の Y.Map のキーはこの表記だけを使う。 */
export const isCanonicalUuid = (value: unknown): value is string =>
  typeof value === "string" && value === value.toLowerCase() && uuidSchema.safeParse(value).success;

/** 画面とタグに使う色（#RRGGBB） */
export const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, { message: "色は #RRGGBB 形式で指定してください" });

export const tagNameSchema = z
  .string()
  .max(TAG_NAME_MAX_LENGTH)
  .refine((value) => value.trim().length > 0, { message: "タグ名を入力してください" });

/**
 * タスクの各フィールドの型（同期文書 ws:{workspaceId}:main の tasks に入る値）。
 * tagIds と description は Yjs の型（Y.Map / Y.XmlFragment）なので含めない。
 */
export const taskFieldSchemas = {
  id: uuidSchema,
  displayId: z.string().nullable(),
  title: taskTitleSchema,
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  assigneeId: uuidSchema.nullable(),
  dueDate: dueDateSchema.nullable(),
  estimate: estimateSchema.nullable(),
  parentTaskId: uuidSchema.nullable(),
  sortKey: z.string(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  createdBy: uuidSchema,
  updatedBy: uuidSchema,
  savedAt: isoDateTimeSchema.nullable(),
  deletedAt: isoDateTimeSchema.nullable(),
} as const;

export type TaskScalarField = keyof typeof taskFieldSchemas;

/** 名前だけで作成したタスクの初期値（仕様書 02 作成時） */
export const TASK_DEFAULTS = {
  displayId: null,
  status: "todo",
  priority: "none",
  assigneeId: null,
  dueDate: null,
  estimate: null,
  parentTaskId: null,
  sortKey: "",
  savedAt: null,
  deletedAt: null,
} as const satisfies Partial<Record<TaskScalarField, unknown>>;

/** 一覧と詳細で扱うタスクの値（Yjs の文書から取り出したもの） */
export type Task = {
  id: string;
  displayId: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  dueDate: string | null;
  estimate: number | null;
  tagIds: string[];
  parentTaskId: string | null;
  sortKey: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  savedAt: string | null;
  deletedAt: string | null;
};

export type Tag = {
  id: string;
  name: string;
  color: string;
};

/** 表示 ID（例: TSK-12）。採番時の接頭辞と連番から作る。 */
export const formatDisplayId = (prefix: string, number: number): string => `${prefix}-${number}`;
