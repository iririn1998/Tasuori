import type { PendingMutation } from "@tanstack/db";
import type { OfflineTransaction } from "@tanstack/offline-transactions";
import type { Task } from "@/schema/taskSchema.ts";

const FAILURES_BEFORE_SHOWN = 3;

export type ChangedTask = {
  type: "insert" | "update" | "delete";
  taskId: string;
  title: string;
};

export type SyncSnapshot = {
  // 送信待ちの ID ごとの、変えたタスク
  unsent: ReadonlyMap<string, ChangedTask>;
  // サーバーのエラーが続き、送れずにいる変更
  failed: (ChangedTask & { transactionId: string }) | null;
  isLeader: boolean;
};

// 1 つの変更は 1 つのタスクだけを変える
export const toChangedTask = ([
  { type, key, original, modified },
]: PendingMutation[]): ChangedTask => ({
  type,
  taskId: String(key),
  title: (type === "insert" ? (modified as Task) : (original as Task)).title,
});

// 同期の状態を画面に出すため、未送信の変更と続けての失敗を数える
export const createSyncTracker = () => {
  let snapshot: SyncSnapshot = { unsent: new Map(), failed: null, isLeader: false };
  let failure = { transactionId: "", count: 0 };
  const finished = new Set<string>();
  const listeners = new Set<() => void>();

  const update = (changes: Partial<SyncSnapshot>) => {
    snapshot = { ...snapshot, ...changes };
    for (const listener of listeners) {
      listener();
    }
  };

  const add = (transactionId: string, change: ChangedTask) => {
    if (finished.has(transactionId) || snapshot.unsent.has(transactionId)) {
      return;
    }
    update({ unsent: new Map(snapshot.unsent).set(transactionId, change) });
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    add,
    // 送信待ちに残っている変更を数える。送り終えて片付けを待つものは数えない
    addOutbox: (transactions: OfflineTransaction[]) => {
      for (const { id, mutations, outboxPhase } of transactions) {
        if (!outboxPhase) {
          add(id, toChangedTask(mutations));
        }
      }
    },
    // 送れた・取り消した変更を外す。まだ外していなければ true を返す
    finish: (transactionId: string) => {
      if (finished.has(transactionId)) {
        return false;
      }
      finished.add(transactionId);
      const unsent = new Map(snapshot.unsent);
      unsent.delete(transactionId);
      if (failure.transactionId === transactionId) {
        failure = { transactionId: "", count: 0 };
      }
      update({
        unsent,
        failed: snapshot.failed?.transactionId === transactionId ? null : snapshot.failed,
      });
      return true;
    },
    fail: (transactionId: string, change: ChangedTask) => {
      const count = failure.transactionId === transactionId ? failure.count + 1 : 1;
      failure = { transactionId, count };
      if (count >= FAILURES_BEFORE_SHOWN) {
        update({ failed: { ...change, transactionId } });
      }
    },
    setLeader: (isLeader: boolean) => update({ isLeader }),
  };
};

export type SyncTracker = ReturnType<typeof createSyncTracker>;
