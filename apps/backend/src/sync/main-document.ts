import * as Y from "yjs";
import { getClientOrigin, SERVER_ORIGIN } from "./origin.ts";
import {
  type EntryChange,
  getTagsMap,
  getTasksMap,
  removeTagFromTasks,
  repairTag,
  repairTask,
} from "./task-repair.ts";

/**
 * チームの所属メンバー（担当者の検証に使う）。
 * 読み込み中に届いた追加・削除は、読み込んだ一覧に後から適用する（DB の読み取りとの前後関係によらず正しくなる）。
 */
export class MemberSet {
  private members: Set<string> | null = null;
  private readonly pending: Array<(members: Set<string>) => void> = [];

  load(userIds: Iterable<string>): void {
    const members = new Set(userIds);
    for (const apply of this.pending.splice(0)) apply(members);
    this.members = members;
  }

  add(userId: string): void {
    if (this.members) this.members.add(userId);
    else this.pending.push((members) => members.add(userId));
  }

  remove(userId: string): void {
    if (this.members) this.members.delete(userId);
    else this.pending.push((members) => members.delete(userId));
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
  private detachObservers: (() => void) | null = null;
  private readonly now: () => Date;

  constructor(workspaceId: string, now: () => Date) {
    this.workspaceId = workspaceId;
    this.now = now;
  }

  attach(doc: Y.Doc): void {
    const tasks = getTasksMap(doc);
    const tags = getTagsMap(doc);

    const onTasks = (
      events: Array<Y.YEvent<Y.AbstractType<unknown>>>,
      transaction: Y.Transaction,
    ) => {
      const client = getClientOrigin(transaction.origin);
      if (!client) return;
      const { changed } = collectChanges(tasks, events);
      for (const taskId of changed.keys()) this.dirtyTaskIds.add(taskId);
      const context = { memberIds: this.members.current, now: this.now(), actorId: client.userId };
      doc.transact(() => {
        for (const [taskId, change] of changed) repairTask(doc, taskId, change, context);
      }, SERVER_ORIGIN);
    };

    const onTags = (
      events: Array<Y.YEvent<Y.AbstractType<unknown>>>,
      transaction: Y.Transaction,
    ) => {
      if (!getClientOrigin(transaction.origin)) return;
      const { changed, deleted } = collectChanges(tags, events);
      doc.transact(() => {
        for (const [tagId, change] of changed) repairTag(doc, tagId, change);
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
