import {
  MAIN_DOCUMENT_KEYS,
  SERVER_OWNED_TASK_FIELDS,
  TASK_DEFAULTS,
  TASK_TAG_IDS_KEY,
  type TaskScalarField,
  colorSchema,
  isCanonicalUuid,
  tagNameSchema,
  taskFieldSchemas,
  uuidSchema,
} from "@tasuori/shared";
import * as Y from "yjs";

// 一覧用の文書（ws:{workspaceId}:main）に届いた変更の型・参照先を検証し、不正な値を直す（仕様書 09 認証・整合性の確認）。
//
// CRDT の更新は取り消せないため、拒否する代わりにサーバーが後から正しい値を書き込む。
// サーバーの書き込みは端末の変更より後になるため、全端末が同じ値に収束する。
// 端末と同時に書き込むと端末の正しい変更を打ち消すおそれがあるので、既定値のある項目は、値が存在しなければ
// 既定値として扱い書き足さない。既定値のない必須の項目（タスク名・作成日時など）は、欠けていれば補う。
// そのため端末は、タスクを作成するときに必須の項目をすべて同じトランザクションで書き込む。
//
// ID は小文字の UUID にそろえる（PostgreSQL が返す表記）。大文字を含むキーのエントリは小文字のキーへ移す。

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

/** 置き換えとして扱う変更（変更前の値は分からない） */
export const replacedChange = (): EntryChange => ({ replaced: true, previous: new Map() });

/** 作成済みタスクの作成日時と作成者。Y.Map ごと送り直されても元の値を保つために、サーバーが覚えておく。 */
export type TaskCreation = { createdAt?: string; createdBy?: string };

export type RepairContext = {
  /** チームに所属している利用者（担当者の参照先） */
  memberIds: ReadonlySet<string>;
  now: Date;
  /** 変更した利用者。作成者・更新者が欠けている・不正なときに使う。読み込み時の点検では null。 */
  actorId: string | null;
  /** サーバーが把握している作成日時と作成者（taskId → 値） */
  creations?: ReadonlyMap<string, TaskCreation>;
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

/** 値を検証し、正しければ正規の表記（UUID は小文字）にした値を返す */
const parseField = (field: TaskScalarField, value: unknown): { valid: boolean; value: unknown } => {
  if (value === undefined) return { valid: false, value };
  const result = taskFieldSchemas[field].safeParse(value);
  return result.success ? { valid: true, value: result.data } : { valid: false, value };
};

/** 作成後は変わらない項目（id はキーから決まる） */
const CREATION_FIELDS = ["createdAt", "createdBy"] as const;

/** 既定値がなく、欠けていても補う項目 */
const REQUIRED_FIELDS: ReadonlySet<TaskScalarField> = new Set([
  "title",
  "createdAt",
  "createdBy",
  "updatedAt",
  "updatedBy",
]);

/** 値が不正・欠落しているときに使う値（undefined なら項目を置かない） */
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

// ---- キーの表記 --------------------------------------------------------------

/** エントリ（タスク・タグ）を、新しいキーで使う Y.Map に写す。入れ子の Y.Map（tagIds）のキーも小文字にそろえる。 */
const copyEntry = (source: Y.Map<unknown>, id: string): Y.Map<unknown> => {
  const entries = new Map<string, unknown>();
  for (const [field, value] of source.entries()) {
    if (value instanceof Y.Map) {
      entries.set(
        field,
        new Y.Map([...value.entries()].map(([key, item]) => [key.toLowerCase(), item] as const)),
      );
    } else if (!(value instanceof Y.AbstractType)) {
      entries.set(field, value);
    }
  }
  entries.set("id", id);
  return new Y.Map(entries);
};

/**
 * エントリのキーを小文字の UUID にそろえ、そろえた後のキーを返す。大文字を含むキーのエントリは小文字のキーへ移す
 * （小文字のキーに同じ ID のエントリがあればそちらを残す）。キーが UUID でない・値が Y.Map でないエントリは削除して null を返す。
 */
const canonicalizeKey = (map: Y.Map<unknown>, key: string): string | null => {
  const entry = map.get(key);
  if (!(entry instanceof Y.Map) || !uuidSchema.safeParse(key).success) {
    deleteIfPresent(map, key);
    return null;
  }
  const canonical = key.toLowerCase();
  if (canonical === key) return key;
  if (!(map.get(canonical) instanceof Y.Map)) map.set(canonical, copyEntry(entry, canonical));
  map.delete(key);
  return canonical;
};

/** タスクのキーをそろえる。移したタスクを親として参照しているタスクも付け替える。 */
export const canonicalizeTaskKey = (doc: Y.Doc, key: string): string | null => {
  const tasks = getTasksMap(doc);
  const canonical = canonicalizeKey(tasks, key);
  if (canonical !== null && canonical !== key) {
    for (const task of tasks.values()) {
      if (task instanceof Y.Map && task.get("parentTaskId") === key)
        task.set("parentTaskId", canonical);
    }
  }
  return canonical;
};

/** タグのキーをそろえる。移したタグを付けているタスクも付け替える。 */
export const canonicalizeTagKey = (doc: Y.Doc, key: string): string | null => {
  const canonical = canonicalizeKey(getTagsMap(doc), key);
  if (canonical !== null && canonical !== key) {
    for (const task of getTasksMap(doc).values()) {
      const tagIds = task instanceof Y.Map ? task.get(TASK_TAG_IDS_KEY) : undefined;
      if (tagIds instanceof Y.Map && tagIds.has(key)) {
        tagIds.delete(key);
        tagIds.set(canonical, true);
      }
    }
  }
  return canonical;
};

// ---- タスクとタグの検証 ------------------------------------------------------

/**
 * タスク 1 件を検証して直す。サーバーのトランザクションの中で、キーをそろえた後（canonicalizeTaskKey）に呼ぶ。
 * change が null のときは読み込み時の点検（変更前の値は分からない）。
 */
export const repairTask = (
  doc: Y.Doc,
  taskId: string,
  change: EntryChange | null,
  context: RepairContext,
): void => {
  if (!isCanonicalUuid(taskId)) {
    const canonical = canonicalizeTaskKey(doc, taskId);
    if (canonical !== null) repairTask(doc, canonical, replacedChange(), context);
    return;
  }
  const tasks = getTasksMap(doc);
  const task = tasks.get(taskId);
  if (!(task instanceof Y.Map)) {
    deleteIfPresent(tasks, taskId);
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
  }

  // 作成日時・作成者は作成後に変えさせない。Y.Map ごと送り直されたときも、サーバーが把握している元の値に戻す。
  const creation = context.creations?.get(taskId);
  for (const field of CREATION_FIELDS) {
    const previous =
      change && !change.replaced && change.previous.has(field)
        ? parseField(field, change.previous.get(field))
        : null;
    const original = creation?.[field] ?? (previous?.valid ? previous.value : undefined);
    if (original !== undefined) setIfChanged(task, field, original);
  }

  setIfChanged(task, "id", taskId);
  const displayId = task.get("displayId");
  if (displayId !== undefined && !taskFieldSchemas.displayId.safeParse(displayId).success) {
    task.delete("displayId");
  }
  const savedAt = task.get("savedAt");
  if (savedAt !== undefined && !taskFieldSchemas.savedAt.safeParse(savedAt).success)
    task.delete("savedAt");

  for (const field of VALIDATED_FIELDS) {
    const value = task.get(field);
    if (value === undefined && !REQUIRED_FIELDS.has(field)) continue;
    const parsed = parseField(field, value);
    if (parsed.valid) {
      // 正しい値でも表記が違えば（大文字の UUID など）正規の表記に直す
      setIfChanged(task, field, parsed.value);
      continue;
    }
    const previous = parseField(field, change?.previous.get(field));
    const replacement = previous.valid ? previous.value : fallbackValue(field, context);
    if (replacement === undefined) deleteIfPresent(task, field);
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

  // タグはタグ ID ごとに追加・削除する（Y.Map<tagId, true>）。存在しないタグへの参照は外し、表記は小文字にそろえる。
  const tagIds = task.get(TASK_TAG_IDS_KEY);
  if (tagIds !== undefined) {
    if (tagIds instanceof Y.Map) {
      const tags = getTagsMap(doc);
      for (const [tagId, value] of [...tagIds.entries()]) {
        const canonical = tagId.toLowerCase();
        if (value !== true || !(tags.get(canonical) instanceof Y.Map)) {
          tagIds.delete(tagId);
        } else if (canonical !== tagId) {
          tagIds.delete(tagId);
          tagIds.set(canonical, true);
        }
      }
    } else {
      task.delete(TASK_TAG_IDS_KEY);
    }
  }
};

/** タグ 1 件を検証して直す。キーをそろえた後（canonicalizeTagKey）に呼ぶ。 */
export const repairTag = (doc: Y.Doc, tagId: string, change: EntryChange | null): void => {
  if (!isCanonicalUuid(tagId)) {
    const canonical = canonicalizeTagKey(doc, tagId);
    if (canonical !== null) repairTag(doc, canonical, replacedChange());
    return;
  }
  const tags = getTagsMap(doc);
  const tag = tags.get(tagId);
  if (!(tag instanceof Y.Map)) {
    deleteIfPresent(tags, tagId);
    return;
  }
  setIfChanged(tag, "id", tagId);
  const fields = [
    ["name", tagNameSchema, FALLBACK_TAG_NAME],
    ["color", colorSchema, FALLBACK_TAG_COLOR],
  ] as const;
  for (const [field, schema, fallback] of fields) {
    const value = tag.get(field);
    if (schema.safeParse(value).success) continue;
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

/** 担当者を未割当に戻す（脱退・除名時）。ID の表記の違いは区別しない。 */
export const unassignTasks = (doc: Y.Doc, userId: string): void => {
  const target = userId.toLowerCase();
  for (const task of getTasksMap(doc).values()) {
    if (!(task instanceof Y.Map)) continue;
    const assigneeId = task.get("assigneeId");
    if (typeof assigneeId === "string" && assigneeId.toLowerCase() === target)
      task.set("assigneeId", null);
  }
};

/** タスクの作成日時と作成者（文書に入っている値） */
export const readTaskCreation = (doc: Y.Doc, taskId: string): TaskCreation | null => {
  const task = getTasksMap(doc).get(taskId);
  if (!(task instanceof Y.Map)) return null;
  const createdAt = task.get("createdAt");
  const createdBy = task.get("createdBy");
  return {
    createdAt: typeof createdAt === "string" ? createdAt : undefined,
    createdBy: typeof createdBy === "string" ? createdBy : undefined,
  };
};

/**
 * 読み込み時の点検。キーの表記をそろえ、全タスク・全タグを検証し、表示 ID を採番記録に合わせる。
 * 参照先の確認がキーの表記に左右されないよう、先にすべてのキーをそろえてから検証する。
 * numbers は採番記録（taskId → 表示 ID）。
 */
export const repairMainDocument = (
  doc: Y.Doc,
  context: RepairContext,
  numbers: ReadonlyMap<string, string>,
): void => {
  const tagIds = new Set<string>();
  for (const key of [...getTagsMap(doc).keys()]) {
    const tagId = canonicalizeTagKey(doc, key);
    if (tagId !== null) tagIds.add(tagId);
  }
  const tasks = getTasksMap(doc);
  const taskIds = new Set<string>();
  for (const key of [...tasks.keys()]) {
    const taskId = canonicalizeTaskKey(doc, key);
    if (taskId !== null) taskIds.add(taskId);
  }
  for (const tagId of tagIds) repairTag(doc, tagId, null);
  for (const taskId of taskIds) repairTask(doc, taskId, null, context);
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
    if (!(task instanceof Y.Map) || !isCanonicalUuid(taskId)) continue;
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
