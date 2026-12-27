import { NonRetriableError, type OfflineConfig } from "@tanstack/offline-transactions";
import { mapValues } from "es-toolkit";
import type { ChangedTask, SyncTracker } from "./createSyncTracker.ts";
import { toChangedTask } from "./createSyncTracker.ts";
import { isRejected } from "./isRejected.ts";
import { isServerError } from "./isServerError.ts";
import { TeamLeftError } from "./TeamLeftError.ts";

type MutationFns = OfflineConfig["mutationFns"];

// 送った結果を記録する。前回から残っていた変更も、断られたら知らせる
export const trackMutationFns = <T extends MutationFns>(
  mutationFns: T,
  {
    tracker,
    discardedIds,
    onRejected,
  }: {
    tracker: SyncTracker;
    discardedIds: Set<string>;
    onRejected: (change: ChangedTask) => void;
  },
) =>
  mapValues(mutationFns, (mutationFn): MutationFns[string] => async (params) => {
    const { id, mutations } = params.transaction;
    const change = toChangedTask(mutations);
    if (discardedIds.has(id)) {
      tracker.finish(id);
      throw new NonRetriableError("破棄した変更は送らない");
    }
    try {
      await mutationFn(params);
      tracker.finish(id);
    } catch (error) {
      // チームから外れて取り消した変更は、チームごとにまとめて知らせる
      if (error instanceof TeamLeftError) {
        tracker.finish(id);
      } else if (isRejected(error)) {
        if (tracker.finish(id)) {
          onRejected(change);
        }
      } else if (isServerError(error)) {
        tracker.fail(id, change);
      }
      throw error;
    }
  }) as T;
