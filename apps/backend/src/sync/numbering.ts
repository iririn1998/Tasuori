import { formatDisplayId } from "@tasuori/shared";
import { and, eq, inArray } from "drizzle-orm";
import { taskNumbers, workspaces } from "../db/schema.ts";
import type { Db } from "../db/types.ts";

// タスクの採番（仕様書 08 更新を確定するルール / 11 Hocuspocus の同期処理）
// 未採番かつ未削除のタスクは、チーム内のカウンター更新と UUID への番号割当を同時に確定する。
// 再送時は採番記録から同じ番号を返し、接頭辞を変更しても発行済みの ID は変えない。

const CHUNK_SIZE = 1000;

const chunk = <T>(items: T[]): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK_SIZE) chunks.push(items.slice(i, i + CHUNK_SIZE));
  return chunks;
};

/**
 * タスクに番号を割り当てる。チームの行を FOR UPDATE でロックしたトランザクションの中で呼ぶ。
 * 既存の採番記録があればそれを使い、なければカウンターを進めて新しい番号を発行する（UUID v7 の順＝作成順）。
 */
export const allocateTaskNumbers = async (
  tx: Db,
  workspace: { id: string; prefix: string; taskCounter: number },
  taskIds: readonly string[],
): Promise<Map<string, string>> => {
  const result = new Map<string, string>();
  for (const ids of chunk([...new Set(taskIds)])) {
    const existing = await tx
      .select()
      .from(taskNumbers)
      .where(and(eq(taskNumbers.workspaceId, workspace.id), inArray(taskNumbers.taskId, ids)));
    for (const row of existing) result.set(row.taskId, formatDisplayId(row.prefix, row.number));
  }

  const missing = taskIds.filter((id) => !result.has(id)).sort();
  if (missing.length === 0) return result;

  let counter = workspace.taskCounter;
  const rows = [...new Set(missing)].map((taskId) => ({
    workspaceId: workspace.id,
    taskId,
    number: ++counter,
    prefix: workspace.prefix,
  }));
  for (const values of chunk(rows)) await tx.insert(taskNumbers).values(values);
  await tx.update(workspaces).set({ taskCounter: counter }).where(eq(workspaces.id, workspace.id));
  for (const row of rows) result.set(row.taskId, formatDisplayId(row.prefix, row.number));
  return result;
};

/** チームの採番記録をすべて読む（taskId → 表示 ID） */
export const loadTaskNumbers = async (
  db: Db,
  workspaceId: string,
): Promise<Map<string, string>> => {
  const rows = await db.select().from(taskNumbers).where(eq(taskNumbers.workspaceId, workspaceId));
  return new Map(rows.map((row) => [row.taskId, formatDisplayId(row.prefix, row.number)]));
};
