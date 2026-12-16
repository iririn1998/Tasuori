import { describe, expect, it } from "vite-plus/test";
import {
  type HierarchyTask,
  canAddChildTask,
  getDirectChildIds,
  resolveTaskHierarchy,
} from "./hierarchy.ts";

// 親子関係の処理（仕様書 03 最大3階層のルール / 08 更新を確定するルール）

const task = (
  id: string,
  parentTaskId: string | null = null,
  deletedAt: string | null = null,
): HierarchyTask => ({
  id,
  parentTaskId,
  deletedAt,
});

const positions = (tasks: HierarchyTask[]) =>
  Object.fromEntries(
    [...resolveTaskHierarchy(tasks)].map(([id, p]) => [id, `${p.parentId ?? "-"}:${p.depth}`]),
  );

describe("resolveTaskHierarchy", () => {
  it("親・子・孫の 3 階層を表示する", () => {
    expect(positions([task("a"), task("b", "a"), task("c", "b")])).toEqual({
      a: "-:1",
      b: "a:2",
      c: "b:3",
    });
  });

  it("A → B → C で A を削除すると B → C が残る。B を削除すると A と C がそれぞれ最上位に残る", () => {
    // 削除操作では直下の子の parentTaskId を外す。外す前の状態（削除済みの親を参照）でも最上位に置く。
    expect(
      positions([task("a", null, "2026-12-14T00:00:00Z"), task("b", "a"), task("c", "b")]),
    ).toEqual({
      b: "-:1",
      c: "b:2",
    });
    expect(positions([task("a"), task("b", "a", "2026-12-14T00:00:00Z"), task("c", "b")])).toEqual({
      a: "-:1",
      c: "-:1",
    });
  });

  it("存在しない親や自分自身を参照するタスクは最上位に置く", () => {
    expect(positions([task("a", "missing"), task("b", "b")])).toEqual({ a: "-:1", b: "-:1" });
  });

  it("循環は ID が最小のタスクで切り、入力の順序によらず同じ結果になる", () => {
    const tasks = [task("b", "c"), task("c", "a"), task("a", "b"), task("d", "a")];
    // b の親は c、c の親は a、a の親は b。最小の a の親を外す。
    const expected = { a: "-:1", c: "a:2", b: "c:3", d: "a:2" };
    expect(positions(tasks)).toEqual(expected);
    expect(positions([...tasks].reverse())).toEqual(expected);
  });

  it("4 階層目以降になるタスクは最上位に置き、その配下の親子関係は維持する", () => {
    const tasks = [
      task("a"),
      task("b", "a"),
      task("c", "b"),
      task("d", "c"),
      task("e", "d"),
      task("f", "e"),
    ];
    expect(positions(tasks)).toEqual({
      a: "-:1",
      b: "a:2",
      c: "b:3",
      d: "-:1",
      e: "d:2",
      f: "e:3",
    });
  });
});

describe("canAddChildTask / getDirectChildIds", () => {
  it("孫には子を追加できない", () => {
    expect([1, 2, 3].map(canAddChildTask)).toEqual([true, true, false]);
  });

  it("削除時に最上位へ移す直下の子を返す", () => {
    const tasks = [
      task("a"),
      task("b", "a"),
      task("c", "b"),
      task("d", "a", "2026-12-14T00:00:00Z"),
    ];
    expect(getDirectChildIds(tasks, "a")).toEqual(["b"]);
  });
});
