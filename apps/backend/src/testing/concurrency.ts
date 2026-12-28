import { sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { expect, vi } from "vitest";
import type { Database } from "../db/client.ts";

const countLockWaiters = async (db: Database) => {
  const [{ waiting }] = await db.execute<{ waiting: number }>(sql`
    select count(*)::int as waiting from pg_stat_activity
    where datname = current_database() and wait_event_type = 'Lock'
  `);
  return waiting;
};

export const waitForLockWaiters = async (db: Database, waiters: number) => {
  await vi.waitFor(
    async () => {
      expect(await countLockWaiters(db)).toBe(waiters);
    },
    { timeout: 5000 },
  );
};

// table への書き込みを止めたまま run を動かし、waiters 個の処理がロック待ちになってから止めるのをやめる。
// 書き込みの直前まで同時に進めて、件数の確認と書き込みの間に割り込まれても上限を超えないかを確かめる
export const runWithWritesBlocked = async <T>(
  db: Database,
  table: PgTable,
  waiters: number,
  run: () => Promise<T>,
) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let markLocked = () => {};
  const locked = new Promise<void>((resolve) => {
    markLocked = resolve;
  });
  const holder = db.transaction(async (tx) => {
    await tx.execute(sql`lock table ${table} in share row exclusive mode`);
    markLocked();
    await released;
  });
  await locked;
  const result = run();
  try {
    await waitForLockWaiters(db, waiters);
  } finally {
    // 待ちきれずに失敗しても、ロックを残さない（残すとテスト後の片付けが止まる）
    release();
    await holder;
  }
  return result;
};
