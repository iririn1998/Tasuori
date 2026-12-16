import { MAX_TASK_DEPTH } from "./task.ts";

// 親子関係の処理（仕様書 03 最大3階層のルール / 08 更新を確定するルール）
// 全端末が同じ結果を得られるよう、入力の並び順に依存しない規則で循環と階層超過を解消する。

export type HierarchyTask = {
  id: string;
  parentTaskId: string | null;
  deletedAt: string | null;
};

export type HierarchyPosition = {
  /** 表示上の親。最上位なら null。 */
  parentId: string | null;
  /** 1 = 最上位、2 = 子、3 = 孫 */
  depth: number;
};

/**
 * 表示に使う親子関係を決める。削除済みのタスクは結果に含めない。
 *
 * - 親が存在しない・削除済み・自分自身のときは最上位に置く。
 * - 親子が循環している場合は、循環に含まれるタスクのうち ID が最小のものを最上位に置いて循環を切る。
 * - 4 階層目以降になるタスクは最上位に置き、その配下の親子関係は維持する（配下も同じ規則で 3 階層以内に収める）。
 */
export const resolveTaskHierarchy = (
  tasks: Iterable<HierarchyTask>,
): Map<string, HierarchyPosition> => {
  const alive = new Map<string, HierarchyTask>();
  for (const task of tasks) {
    if (task.deletedAt === null) alive.set(task.id, task);
  }

  const parentOf = new Map<string, string | null>();
  for (const task of alive.values()) {
    const parentId = task.parentTaskId;
    parentOf.set(
      task.id,
      parentId !== null && parentId !== task.id && alive.has(parentId) ? parentId : null,
    );
  }

  // 親をたどると各タスクの行き先は 1 つなので、循環は連結成分ごとに高々 1 つ。
  // 循環の中で ID が最小のタスクの親を外す（どこから探索しても同じ結果になる）。
  const state = new Map<string, "visiting" | "done">();
  for (const startId of alive.keys()) {
    if (state.has(startId)) continue;
    const path: string[] = [];
    let currentId: string | null = startId;
    while (currentId !== null && !state.has(currentId)) {
      state.set(currentId, "visiting");
      path.push(currentId);
      currentId = parentOf.get(currentId) ?? null;
    }
    if (currentId !== null && state.get(currentId) === "visiting") {
      const cycle = path.slice(path.indexOf(currentId));
      const cutId = cycle.reduce((min, id) => (id < min ? id : min));
      parentOf.set(cutId, null);
    }
    for (const id of path) state.set(id, "done");
  }

  const children = new Map<string, string[]>();
  const roots: string[] = [];
  for (const [id, parentId] of parentOf) {
    if (parentId === null) {
      roots.push(id);
    } else {
      const siblings = children.get(parentId);
      if (siblings) siblings.push(id);
      else children.set(parentId, [id]);
    }
  }

  const result = new Map<string, HierarchyPosition>();
  const stack: Array<{ id: string; parentId: string | null; depth: number }> = roots.map((id) => ({
    id,
    parentId: null,
    depth: 1,
  }));
  while (stack.length > 0) {
    const node = stack.pop()!;
    const position =
      node.depth > MAX_TASK_DEPTH
        ? { parentId: null, depth: 1 }
        : { parentId: node.parentId, depth: node.depth };
    result.set(node.id, position);
    for (const childId of children.get(node.id) ?? []) {
      stack.push({ id: childId, parentId: node.id, depth: position.depth + 1 });
    }
  }
  return result;
};

/** その階層のタスクに子を追加できるか。孫（3 階層目）には追加操作を出さない。 */
export const canAddChildTask = (depth: number): boolean => depth < MAX_TASK_DEPTH;

/**
 * タスクを削除したときに最上位へ移す直下の子（削除済みを除く）。
 * 削除はそのタスクだけを論理削除し、直下の子の parentTaskId を null にする。それより下の親子関係は維持する。
 */
export const getDirectChildIds = (tasks: Iterable<HierarchyTask>, parentId: string): string[] => {
  const ids: string[] = [];
  for (const task of tasks) {
    if (task.deletedAt === null && task.parentTaskId === parentId && task.id !== parentId)
      ids.push(task.id);
  }
  return ids;
};
