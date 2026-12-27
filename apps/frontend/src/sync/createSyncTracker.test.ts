import type { PendingMutation } from "@tanstack/db";
import type { OfflineTransaction } from "@tanstack/offline-transactions";
import { createTask } from "@/test/createTask.ts";
import { createSyncTracker, toChangedTask, type ChangedTask } from "./createSyncTracker.ts";

const change = (taskId: string): ChangedTask => ({ type: "update", taskId, title: taskId });

const mutation = (type: PendingMutation["type"], original: object, modified: object) =>
  ({ type, key: "task-1", original, modified }) as PendingMutation;

describe("toChangedTask", () => {
  it("作成はできるタスクの名前、更新と削除は変える前の名前を使う", () => {
    const before = createTask(1, { title: "変更前" });
    const after = { ...before, title: "変更後" };

    expect(toChangedTask([mutation("insert", {}, after)])).toEqual({
      type: "insert",
      taskId: "task-1",
      title: "変更後",
    });
    expect(toChangedTask([mutation("update", before, after)]).title).toBe("変更前");
    expect(toChangedTask([mutation("delete", before, before)]).title).toBe("変更前");
  });
});

describe("createSyncTracker", () => {
  it("未送信の変更を数え、送れたら外して知らせる", () => {
    const tracker = createSyncTracker();
    const listener = vi.fn();
    tracker.subscribe(listener);

    tracker.add("tx-1", change("a"));
    tracker.add("tx-2", change("b"));
    expect([...tracker.getSnapshot().unsent.keys()]).toEqual(["tx-1", "tx-2"]);

    expect(tracker.finish("tx-1")).toBe(true);
    expect(tracker.finish("tx-1")).toBe(false);
    expect([...tracker.getSnapshot().unsent.keys()]).toEqual(["tx-2"]);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("外した変更は、後から送信待ちに見つかっても数えない", () => {
    const tracker = createSyncTracker();
    tracker.finish("tx-1");
    const pending = (id: string, outboxPhase?: OfflineTransaction["outboxPhase"]) =>
      ({
        id,
        outboxPhase,
        mutations: [mutation("update", createTask(1), createTask(1))],
      }) as OfflineTransaction;

    tracker.addOutbox([pending("tx-1"), pending("tx-2"), pending("tx-3", "deletion-pending")]);

    expect([...tracker.getSnapshot().unsent.keys()]).toEqual(["tx-2"]);
  });

  it("同じ変更が 3 回続けて失敗したら、送れずにいる変更として出す", () => {
    const tracker = createSyncTracker();
    tracker.add("tx-1", change("a"));

    tracker.fail("tx-1", change("a"));
    tracker.fail("tx-1", change("a"));
    expect(tracker.getSnapshot().failed).toBeNull();
    tracker.fail("tx-1", change("a"));
    expect(tracker.getSnapshot().failed).toEqual({ ...change("a"), transactionId: "tx-1" });
  });

  it("別の変更の失敗は、続けての回数に数えない", () => {
    const tracker = createSyncTracker();

    tracker.fail("tx-1", change("a"));
    tracker.fail("tx-1", change("a"));
    tracker.fail("tx-2", change("b"));
    tracker.fail("tx-2", change("b"));

    expect(tracker.getSnapshot().failed).toBeNull();
  });

  it("送れずにいた変更を外すと、失敗の表示と回数を戻す", () => {
    const tracker = createSyncTracker();
    tracker.add("tx-1", change("a"));
    tracker.add("tx-2", change("b"));
    for (let i = 0; i < 3; i++) {
      tracker.fail("tx-1", change("a"));
    }

    tracker.finish("tx-2");
    expect(tracker.getSnapshot().failed?.transactionId).toBe("tx-1");
    tracker.finish("tx-1");
    expect(tracker.getSnapshot().failed).toBeNull();
    tracker.fail("tx-3", change("c"));
    expect(tracker.getSnapshot().failed).toBeNull();
  });
});
