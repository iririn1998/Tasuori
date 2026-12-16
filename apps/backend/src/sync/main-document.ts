import * as Y from "yjs";
import { getClientOrigin, SERVER_ORIGIN } from "./origin.ts";
import {
  type EntryChange,
  type TaskCreation,
  canonicalizeTagKey,
  canonicalizeTaskKey,
  getTagsMap,
  getTasksMap,
  readTaskCreation,
  removeTagFromTasks,
  repairTag,
  repairTask,
  replacedChange,
} from "./task-repair.ts";

/**
 * チームの所属メンバー（担当者の検証に使う）。ID は小文字の表記で持つ。
 * 読み込み中に届いた追加・削除は、読み込んだ一覧に後から適用する（DB の読み取りとの前後関係によらず正しくなる）。
 */
export class MemberSet {
  private members: Set<string> | null = null;
  private readonly pending: Array<(members: Set<string>) => void> = [];

  load(userIds: Iterable<string>): void {
    const members = new Set([...userIds].map((userId) => userId.toLowerCase()));
    for (const apply of this.pending.splice(0)) apply(members);
    this.members = members;
  }

  add(userId: string): void {
    const id = userId.toLowerCase();
    if (this.members) this.members.add(id);
    else this.pending.push((members) => members.add(id));
  }

  remove(userId: string): void {
    const id = userId.toLowerCase();
    if (this.members) this.members.delete(id);
    else this.pending.push((members) => members.delete(id));
  }

  get current(): ReadonlySet<string> {
    return this.members ?? new Set();
  }
}

const recordChange = (changes: Map<string, EntryChange>, key: string): EntryChange => {
  let change = changes.get(key);
  if (!change) {
    change = { replaced: false, previous: new Map() };
    changes.set(key, change);
  }
  return change;
};

/**
 * 変更のあったエントリのキーを小文字の UUID にそろえる。小文字のキーへ移したエントリは新しい Y.Map なので、置き換えとして扱う。
 * 参照先の確認がキーの表記に左右されないよう、検証の前にまとめて行う。
 */
const canonicalizeChanges = (
  changed: Map<string, EntryChange>,
  canonicalize: (key: string) => string | null,
): Map<string, EntryChange> => {
  const result = new Map<string, EntryChange>();
  for (const [key, change] of changed) {
    const id = canonicalize(key);
    if (id === null) continue;
    const entry = id === key ? change : replacedChange();
    if (!result.get(id)?.replaced) result.set(id, entry);
  }
  return result;
};

/** Y.Map の observeDeep のイベントから、どのエントリ（タスク・タグ）がどう変わったかをまとめる */
const collectChanges = (root: Y.Map<unknown>, events: Array<Y.YEvent<Y.AbstractType<unknown>>>) => {
  const changed = new Map<string, EntryChange>();
  const deleted: string[] = [];
  for (const event of events) {
    if (event.target === root) {
      for (const [key, { action }] of event.changes.keys) {
        if (action === "delete") deleted.push(key);
        else recordChange(changed, key).replaced = true;
      }
      continue;
    }
    const key = event.path[0];
    if (typeof key !== "string") continue;
    const change = recordChange(changed, key);
    if (event.path.length === 1 && event instanceof Y.YMapEvent) {
      for (const [field, { oldValue }] of event.changes.keys) {
        if (!change.previous.has(field)) change.previous.set(field, oldValue);
      }
    }
  }
  return { changed, deleted };
};

/**
 * 読み込み中の一覧用の文書に付随するサーバー側の状態。
 * 端末からの変更を監視して検証・修復し、保存時に保存日時を記録するタスクを集める。
 */
export class MainDocumentState {
  readonly workspaceId: string;
  readonly members = new MemberSet();
  /** 前回の保存以降に端末が変更したタスク */
  private dirtyTaskIds = new Set<string>();
  /** 作成済みタスクの作成日時と作成者。タスクが Y.Map ごと送り直されても元の値に戻すために使う。 */
  private readonly creations = new Map<string, TaskCreation>();
  private detachObservers: (() => void) | null = null;
  private readonly now: () => Date;

  constructor(workspaceId: string, now: () => Date) {
    this.workspaceId = workspaceId;
    this.now = now;
  }

  attach(doc: Y.Doc): void {
    const tasks = getTasksMap(doc);
    const tags = getTagsMap(doc);
    for (const taskId of tasks.keys()) this.rememberCreation(doc, taskId);

    const onTasks = (
      events: Array<Y.YEvent<Y.AbstractType<unknown>>>,
      transaction: Y.Transaction,
    ) => {
      const client = getClientOrigin(transaction.origin);
      if (!client) return;
      const { changed } = collectChanges(tasks, events);
      const context = {
        memberIds: this.members.current,
        now: this.now(),
        actorId: client.userId,
        creations: this.creations,
      };
      doc.transact(() => {
        const changes = canonicalizeChanges(changed, (key) => canonicalizeTaskKey(doc, key));
        for (const [taskId, change] of changes) {
          this.dirtyTaskIds.add(taskId);
          repairTask(doc, taskId, change, context);
        }
        for (const taskId of changes.keys()) this.rememberCreation(doc, taskId);
      }, SERVER_ORIGIN);
    };

    const onTags = (
      events: Array<Y.YEvent<Y.AbstractType<unknown>>>,
      transaction: Y.Transaction,
    ) => {
      if (!getClientOrigin(transaction.origin)) return;
      const { changed, deleted } = collectChanges(tags, events);
      doc.transact(() => {
        const changes = canonicalizeChanges(changed, (key) => canonicalizeTagKey(doc, key));
        for (const [tagId, change] of changes) repairTag(doc, tagId, change);
        for (const tagId of deleted) removeTagFromTasks(doc, tagId);
      }, SERVER_ORIGIN);
    };

    tasks.observeDeep(onTasks);
    tags.observeDeep(onTags);
    this.detachObservers = () => {
      tasks.unobserveDeep(onTasks);
      tags.unobserveDeep(onTags);
    };
  }

  /** 作成日時と作成者を覚える。一度覚えた値は変えない（欠けていた項目だけ補う）。 */
  private rememberCreation(doc: Y.Doc, taskId: string): void {
    const current = readTaskCreation(doc, taskId);
    if (!current) return;
    const known = this.creations.get(taskId);
    const createdAt = known?.createdAt ?? current.createdAt;
    const createdBy = known?.createdBy ?? current.createdBy;
    if (createdAt !== undefined || createdBy !== undefined)
      this.creations.set(taskId, { createdAt, createdBy });
  }

  detach(): void {
    this.detachObservers?.();
    this.detachObservers = null;
  }

  /** 保存の開始時に呼ぶ。保存に失敗したら restoreDirty で戻す。 */
  takeDirtyTaskIds(): Set<string> {
    const taken = this.dirtyTaskIds;
    this.dirtyTaskIds = new Set();
    return taken;
  }

  restoreDirtyTaskIds(taskIds: Iterable<string>): void {
    for (const taskId of taskIds) this.dirtyTaskIds.add(taskId);
  }
}
