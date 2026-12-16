import {
  MAIN_DOCUMENT_KEYS,
  SERVER_OWNED_TASK_FIELDS,
  TASK_DEFAULTS,
  TASK_TAG_IDS_KEY,
  type TaskScalarField,
  colorSchema,
  tagNameSchema,
  taskFieldSchemas,
  uuidSchema,
} from "@tasuori/shared";
import * as Y from "yjs";

// 一覧用の文書（ws:{workspaceId}:main）に届いた変更の型・参照先を検証し、不正な値を直す（仕様書 09 認証・整合性の確認）。
//
// CRDT の更新は取り消せないため、拒否する代わりにサーバーが後から正しい値を書き込む。
// サーバーの書き込みは端末の変更より後になるため、全端末が同じ値に収束する。
// 端末と同時に書き込むと端末の正しい変更を打ち消すおそれがあるので、値が存在しない項目は既定値として扱い、書き足さない。

export const FALLBACK_TASK_TITLE = "無題のタスク";
export const FALLBACK_TAG_NAME = "タグ";
export const FALLBACK_TAG_COLOR = "#4B5563";

export const getTasksMap = (doc: Y.Doc): Y.Map<unknown> => doc.getMap(MAIN_DOCUMENT_KEYS.tasks);
export const getTagsMap = (doc: Y.Doc): Y.Map<unknown> => doc.getMap(MAIN_DOCUMENT_KEYS.tags);

/** 端末からの 1 回の変更で、あるタスク（またはタグ）に起きたこと */
export type EntryChange = {
  /** Y.Map ごと追加・置き換えられた */
  replaced: boolean;
  /** 変更されたキーと変更前の値（変更前に存在しなければ undefined） */
  previous: Map<string, unknown>;
};

export type RepairContext = {
  /** チームに所属している利用者（担当者の参照先） */
  memberIds: ReadonlySet<string>;
  now: Date;
  /** 変更した利用者。作成者・更新者が不正なときに使う。読み込み時の点検では null。 */
  actorId: string | null;
};

const setIfChanged = (map: Y.Map<unknown>, key: string, value: unknown) => {
  if (map.get(key) !== value) map.set(key, value);
};

const deleteIfPresent = (map: Y.Map<unknown>, key: string) => {
  if (map.has(key)) map.delete(key);
};

/** 変更前の値に戻す。変更前に存在しなければ削除する。 */
const restore = (map: Y.Map<unknown>, key: string, previous: unknown) => {
  if (previous === undefined) deleteIfPresent(map, key);
  else setIfChanged(map, key, previous);
};

/** 作成後は変わらない項目 */
const IMMUTABLE_FIELDS = ["id", "createdAt", "createdBy"] as const;

/** 存在する値が不正なときに使う値 */
const fallbackValue = (field: TaskScalarField, context: RepairContext): unknown => {
  switch (field) {
    case "title":
      return FALLBACK_TASK_TITLE;
    case "createdAt":
    case "updatedAt":
      return context.now.toISOString();
    case "createdBy":
    case "updatedBy":
      return context.actorId ?? undefined;
    case "id":
    case "displayId":
    case "savedAt":
      return undefined;
    default:
      return TASK_DEFAULTS[field];
  }
};

const VALIDATED_FIELDS = (Object.keys(taskFieldSchemas) as TaskScalarField[]).filter(
  (field) => field !== "id" && field !== "displayId" && field !== "savedAt",
);

/**
 * タスク 1 件を検証して直す。サーバーのトランザクションの中で呼ぶ。
 * change が null のときは読み込み時の点検（変更前の値は分からない）。
 */
export const repairTask = (
  doc: Y.Doc,
  taskId: string,
  change: EntryChange | null,
  context: RepairContext,
): void => {
  const tasks = getTasksMap(doc);
  const task = tasks.get(taskId);
  if (!uuidSchema.safeParse(taskId).success || !(task instanceof Y.Map)) {
    if (tasks.has(taskId)) tasks.delete(taskId);
    return;
  }

  // サーバーが確定する項目（表示 ID・保存日時）は端末の値で上書きさせない。
  // Y.Map ごと送り直されたタスクは表示 ID を外し、保存時に採番記録から同じ番号を付け直す。
  if (change?.replaced) {
    for (const field of SERVER_OWNED_TASK_FIELDS) deleteIfPresent(task, field);
  } else if (change) {
    for (const field of SERVER_OWNED_TASK_FIELDS) {
      if (change.previous.has(field)) restore(task, field, change.previous.get(field));
    }
    for (const field of IMMUTABLE_FIELDS) {
      const previous = change.previous.get(field);
      if (previous !== undefined) setIfChanged(task, field, previous);
    }
  }

  if (task.has("id")) setIfChanged(task, "id", taskId);
  const displayId = task.get("displayId");
  if (displayId !== undefined && !taskFieldSchemas.displayId.safeParse(displayId).success) {
    task.delete("displayId");
  }
  const savedAt = task.get("savedAt");
  if (savedAt !== undefined && !taskFieldSchemas.savedAt.safeParse(savedAt).success)
    task.delete("savedAt");

  for (const field of VALIDATED_FIELDS) {
    const value = task.get(field);
    if (value === undefined || taskFieldSchemas[field].safeParse(value).success) continue;
    const previous = change?.previous.get(field);
    const replacement =
      previous !== undefined && taskFieldSchemas[field].safeParse(previous).success
        ? previous
        : fallbackValue(field, context);
    if (replacement === undefined) task.delete(field);
    else task.set(field, replacement);
  }

  // 参照先の確認：担当者はチームのメンバー、親は同じ文書のタスク
  const assigneeId = task.get("assigneeId");
  if (typeof assigneeId === "string" && !context.memberIds.has(assigneeId))
    task.set("assigneeId", null);
  const parentTaskId = task.get("parentTaskId");
  if (
    typeof parentTaskId === "string" &&
    (parentTaskId === taskId || !(tasks.get(parentTaskId) instanceof Y.Map))
  ) {
    task.set("parentTaskId", null);
  }

  // タグはタグ ID ごとに追加・削除する（Y.Map<tagId, true>）。存在しないタグへの参照は外す。
  const tagIds = task.get(TASK_TAG_IDS_KEY);
  if (tagIds !== undefined) {
    if (tagIds instanceof Y.Map) {
      const tags = getTagsMap(doc);
      for (const [tagId, value] of [...tagIds.entries()]) {
        if (value !== true || !(tags.get(tagId) instanceof Y.Map)) tagIds.delete(tagId);
      }
    } else {
      task.delete(TASK_TAG_IDS_KEY);
    }
  }
};

/** タグ 1 件を検証して直す */
export const repairTag = (doc: Y.Doc, tagId: string, change: EntryChange | null): void => {
  const tags = getTagsMap(doc);
  const tag = tags.get(tagId);
  if (!uuidSchema.safeParse(tagId).success || !(tag instanceof Y.Map)) {
    if (tags.has(tagId)) tags.delete(tagId);
    return;
  }
  if (tag.has("id")) setIfChanged(tag, "id", tagId);
  const fields = [
    ["name", tagNameSchema, FALLBACK_TAG_NAME],
    ["color", colorSchema, FALLBACK_TAG_COLOR],
  ] as const;
  for (const [field, schema, fallback] of fields) {
    const value = tag.get(field);
    if (value === undefined || schema.safeParse(value).success) continue;
    const previous = change?.previous.get(field);
    tag.set(
      field,
      previous !== undefined && schema.safeParse(previous).success ? previous : fallback,
    );
  }
};

/** 削除したタグをすべてのタスクから外す（タグを削除してもタスクは残る） */
export const removeTagFromTasks = (doc: Y.Doc, tagId: string): void => {
  for (const task of getTasksMap(doc).values()) {
    if (!(task instanceof Y.Map)) continue;
    const tagIds = task.get(TASK_TAG_IDS_KEY);
    if (tagIds instanceof Y.Map && tagIds.has(tagId)) tagIds.delete(tagId);
  }
};

/** 担当者を未割当に戻す（脱退・除名時） */
export const unassignTasks = (doc: Y.Doc, userId: string): void => {
  for (const task of getTasksMap(doc).values()) {
    if (task instanceof Y.Map && task.get("assigneeId") === userId) task.set("assigneeId", null);
  }
};

/**
 * 読み込み時の点検。全タスク・全タグを検証し、表示 ID を採番記録に合わせる。
 * numbers は採番記録（taskId → 表示 ID）。
 */
export const repairMainDocument = (
  doc: Y.Doc,
  context: RepairContext,
  numbers: ReadonlyMap<string, string>,
): void => {
  for (const tagId of [...getTagsMap(doc).keys()]) repairTag(doc, tagId, null);
  const tasks = getTasksMap(doc);
  for (const taskId of [...tasks.keys()]) repairTask(doc, taskId, null, context);
  for (const [taskId, task] of tasks.entries()) {
    if (!(task instanceof Y.Map)) continue;
    const displayId = numbers.get(taskId);
    if (displayId !== undefined) setIfChanged(task, "displayId", displayId);
    else deleteIfPresent(task, "displayId");
  }
};

/** 採番が必要なタスク（未採番かつ未削除）の ID */
export const findUnnumberedTaskIds = (doc: Y.Doc): string[] => {
  const ids: string[] = [];
  for (const [taskId, task] of getTasksMap(doc).entries()) {
    if (!(task instanceof Y.Map) || !uuidSchema.safeParse(taskId).success) continue;
    const displayId = task.get("displayId");
    const deletedAt = task.get("deletedAt");
    if (
      (displayId === undefined || displayId === null) &&
      (deletedAt === undefined || deletedAt === null)
    ) {
      ids.push(taskId);
    }
  }
  return ids;
};
