import { sValidator } from "@hono/standard-validator";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import * as v from "valibot";
import type { Database, Transaction } from "../db/client.ts";
import { lockWorkspace } from "../db/locks.ts";
import { tasks, workspaces } from "../db/schema.ts";
import type { Notifier } from "../realtime/notifier.ts";
import { rejectInvalidInput, uuidSchema } from "../validation.ts";
import { memberIdsOf } from "../workspaces/memberIds.ts";
import type { MemberEnv } from "../workspaces/requireMembership.ts";
import { MAX_TASK_DEPTH, taskCreationSchema, taskUpdateSchema } from "./schema.ts";

const taskColumns = {
  id: tasks.id,
  numberPrefix: tasks.numberPrefix,
  number: tasks.number,
  title: tasks.title,
  status: tasks.status,
  priority: tasks.priority,
  assigneeId: tasks.assigneeId,
  dueDate: tasks.dueDate,
  estimate: tasks.estimate,
  parentTaskId: tasks.parentTaskId,
  sortKey: tasks.sortKey,
  createdAt: tasks.createdAt,
  updatedAt: tasks.updatedAt,
  updatedBy: tasks.updatedBy,
  deletedAt: tasks.deletedAt,
};

const toTask = <T extends { numberPrefix: string; number: number }>({
  numberPrefix,
  number,
  ...task
}: T) => ({
  ...task,
  displayId: `${numberPrefix}-${number}`,
});

// 端末の時計が進んでいても、未来の時刻にはしない
const notAfterNow = (time: Date) => sql`least(${time.toISOString()}::timestamptz, now())`;

const findTask = async (tx: Transaction, workspaceId: string, taskId: string) => {
  const [task] = await tx
    .select(taskColumns)
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.workspaceId, workspaceId)));
  return task;
};

// 削除された親に足した子は最上位に置く（仕様書 08）。存在しない親と、3 階層を超える子は受け付けない
const placeUnder = async (tx: Transaction, workspaceId: string, parentTaskId: string | null) => {
  if (parentTaskId === null) {
    return null;
  }
  const parent = await findTask(tx, workspaceId, parentTaskId);
  if (!parent) {
    return "INVALID";
  }
  if (parent.deletedAt) {
    return null;
  }
  let parentDepth = 1;
  for (let ancestor = parent; ancestor.parentTaskId !== null; parentDepth++) {
    ancestor = await findTask(tx, workspaceId, ancestor.parentTaskId);
  }
  return parentDepth < MAX_TASK_DEPTH ? parent.id : "INVALID";
};

export const taskRoutes = ({ db, notifier }: { db: Database; notifier: Notifier }) =>
  new Hono<MemberEnv>()
    .get("/", async (c) => {
      const rows = await db
        .select(taskColumns)
        .from(tasks)
        .where(and(eq(tasks.workspaceId, c.var.workspaceId), isNull(tasks.deletedAt)))
        .orderBy(asc(tasks.number));
      return c.json({ tasks: rows.map(toTask) });
    })
    // 同じ ID で届いたら、作り直さずに保存済みのものを返す（再送で 2 つ作らない）
    .post("/", sValidator("json", taskCreationSchema, rejectInvalidInput), async (c) => {
      const { workspaceId, userId } = c.var;
      const { id, parentTaskId, createdAt, ...input } = c.req.valid("json");
      const result = await db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId);
        if (!(await memberIdsOf(tx, workspaceId)).includes(userId)) {
          return "NOT_FOUND";
        }
        const [existing] = await tx
          .select({ workspaceId: tasks.workspaceId })
          .from(tasks)
          .where(eq(tasks.id, id));
        if (existing) {
          return existing.workspaceId === workspaceId
            ? { task: await findTask(tx, workspaceId, id), created: false }
            : "TAKEN";
        }
        const placedParentId = await placeUnder(tx, workspaceId, parentTaskId);
        if (placedParentId === "INVALID") {
          return "INVALID";
        }
        const [counter] = await tx
          .update(workspaces)
          .set({ taskCounter: sql`${workspaces.taskCounter} + 1` })
          .where(eq(workspaces.id, workspaceId))
          .returning({ number: workspaces.taskCounter, numberPrefix: workspaces.idPrefix });
        const [task] = await tx
          .insert(tasks)
          .values({
            ...input,
            ...counter,
            id,
            workspaceId,
            status: "todo",
            priority: "none",
            parentTaskId: placedParentId,
            createdAt: notAfterNow(createdAt),
            updatedAt: notAfterNow(createdAt),
            createdBy: userId,
            updatedBy: userId,
          })
          .returning(taskColumns);
        return { task, created: true };
      });
      if (result === "NOT_FOUND") {
        return c.json({ error: "Not Found" }, 404);
      }
      if (result === "TAKEN") {
        return c.json({ error: "Conflict", code: "TASK_ID_TAKEN" }, 409);
      }
      if (result === "INVALID") {
        return c.json({ error: "Bad Request" }, 400);
      }
      if (result.created) {
        await notifier.notifyMembers(workspaceId, "tasks");
      }
      return c.json({ tasks: [toTask(result.task)] }, result.created ? 201 : 200);
    })
    // 項目ごとに、後から届いた変更を残す。更新日時は戻さず、進んだときだけ更新者を変える
    .patch("/:taskId", sValidator("json", taskUpdateSchema, rejectInvalidInput), async (c) => {
      const { workspaceId, userId } = c.var;
      const taskId = c.req.param("taskId");
      if (!v.is(uuidSchema, taskId)) {
        return c.json({ error: "Not Found" }, 404);
      }
      const { updatedAt, ...changes } = c.req.valid("json");
      const result = await db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId);
        const memberIds = await memberIdsOf(tx, workspaceId);
        if (!memberIds.includes(userId)) {
          return undefined;
        }
        const current = await findTask(tx, workspaceId, taskId);
        if (!current || current.deletedAt) {
          return current && { task: current, updated: false };
        }
        const assigneeId =
          changes.assigneeId && !memberIds.includes(changes.assigneeId) ? null : changes.assigneeId;
        const editedAt = notAfterNow(updatedAt);
        const [task] = await tx
          .update(tasks)
          .set({
            ...changes,
            assigneeId,
            updatedAt: sql`greatest(${tasks.updatedAt}, ${editedAt})`,
            updatedBy: sql`case when ${editedAt} > ${tasks.updatedAt} then ${userId} else ${tasks.updatedBy} end`,
          })
          .where(eq(tasks.id, taskId))
          .returning(taskColumns);
        return { task, updated: true };
      });
      if (!result) {
        return c.json({ error: "Not Found" }, 404);
      }
      if (result.updated) {
        await notifier.notifyMembers(workspaceId, "tasks");
      }
      return c.json({ tasks: [toTask(result.task)] });
    })
    // 論理削除し、直下の子を最上位へ移す。孫は子の下に残る（仕様書 03）
    .delete("/:taskId", async (c) => {
      const { workspaceId, userId } = c.var;
      const taskId = c.req.param("taskId");
      if (!v.is(uuidSchema, taskId)) {
        return c.json({ error: "Not Found" }, 404);
      }
      const result = await db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId);
        if (!(await memberIdsOf(tx, workspaceId)).includes(userId)) {
          return undefined;
        }
        const current = await findTask(tx, workspaceId, taskId);
        if (!current || current.deletedAt) {
          return current && { tasks: [current], deleted: false };
        }
        const [task] = await tx
          .update(tasks)
          .set({ deletedAt: sql`now()` })
          .where(eq(tasks.id, taskId))
          .returning(taskColumns);
        const children = await tx
          .update(tasks)
          .set({ parentTaskId: null })
          .where(and(eq(tasks.parentTaskId, taskId), isNull(tasks.deletedAt)))
          .returning(taskColumns);
        return { tasks: [task, ...children], deleted: true };
      });
      if (!result) {
        return c.json({ error: "Not Found" }, 404);
      }
      if (result.deleted) {
        await notifier.notifyMembers(workspaceId, "tasks");
      }
      return c.json({ tasks: result.tasks.map(toTask) });
    });
