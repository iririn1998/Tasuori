import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { tasks, workspaceMembers, workspaces } from "../db/schema.ts";
import { createHub } from "../realtime/hub.ts";
import { createTestApp, requestAs } from "../testing/app.ts";
import { runWithWritesBlocked } from "../testing/concurrency.ts";
import { useTestDatabase } from "../testing/database.ts";
import { recordMessages } from "../testing/realtime.ts";

const db = useTestDatabase();
const hub = createHub();
const app = createTestApp(db, { hub });

const HOUR = 60 * 60 * 1000;
const EDITED_AT = "2026-12-01T00:00:00.000Z";
const LATER = "2026-12-02T00:00:00.000Z";

const createWorkspace = async (memberIds: string[]) => {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: "開発チーム", idPrefix: "TSK" })
    .returning();
  await db
    .insert(workspaceMembers)
    .values(memberIds.map((userId) => ({ workspaceId: workspace.id, userId })));
  return workspace.id;
};

// 他の人が EDITED_AT に作ったタスクを、API を通さずに入れる
const insertTask = async (workspaceId: string, values: Partial<typeof tasks.$inferInsert> = {}) => {
  const [{ number }] = await db
    .update(workspaces)
    .set({ taskCounter: sql`${workspaces.taskCounter} + 1` })
    .where(eq(workspaces.id, workspaceId))
    .returning({ number: workspaces.taskCounter });
  const [task] = await db
    .insert(tasks)
    .values({
      id: crypto.randomUUID(),
      workspaceId,
      number,
      numberPrefix: "TSK",
      title: "既存のタスク",
      status: "todo",
      priority: "none",
      sortKey: "a0",
      createdAt: new Date(EDITED_AT),
      updatedAt: new Date(EDITED_AT),
      createdBy: "user_other",
      updatedBy: "user_other",
      ...values,
    })
    .returning();
  return task;
};

const taskOf = async (taskId: string) => {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
  return task;
};

const tasksPath = (workspaceId: string) => `/workspaces/${workspaceId}/tasks`;

type TaskJson = {
  id: string;
  displayId: string;
  parentTaskId: string | null;
  createdAt: string;
  updatedAt: string;
};

const tasksOf = async (res: Response) => ((await res.json()) as { tasks: TaskJson[] }).tasks;

const create = (userId: string, workspaceId: string, body: Record<string, unknown> = {}) =>
  requestAs(app, userId, tasksPath(workspaceId), {
    method: "POST",
    body: {
      id: crypto.randomUUID(),
      title: "設計",
      parentTaskId: null,
      sortKey: "a0",
      createdAt: EDITED_AT,
      ...body,
    },
  });

const createTask = async (workspaceId: string, body: Record<string, unknown> = {}) => {
  const [task] = await tasksOf(await create("user_me", workspaceId, body));
  return task;
};

const update = (userId: string, workspaceId: string, taskId: string, body: unknown) =>
  requestAs(app, userId, `${tasksPath(workspaceId)}/${taskId}`, { method: "PATCH", body });

const remove = (userId: string, workspaceId: string, taskId: string) =>
  requestAs(app, userId, `${tasksPath(workspaceId)}/${taskId}`, { method: "DELETE" });

describe("GET /api/workspaces/:workspaceId/tasks", () => {
  it("チームの削除していないタスクを、番号の順に返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const first = await insertTask(workspaceId, {
      title: "設計",
      status: "in_progress",
      priority: "high",
      assigneeId: "user_me",
      dueDate: "2026-12-31",
      estimate: 0.5,
      sortKey: "a0",
    });
    await insertTask(workspaceId, { deletedAt: new Date() });
    const third = await insertTask(workspaceId, { parentTaskId: first.id, sortKey: "a1" });
    await insertTask(await createWorkspace(["user_me"]));

    const res = await requestAs(app, "user_me", tasksPath(workspaceId));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      tasks: [
        {
          id: first.id,
          displayId: "TSK-1",
          title: "設計",
          status: "in_progress",
          priority: "high",
          assigneeId: "user_me",
          dueDate: "2026-12-31",
          estimate: 0.5,
          parentTaskId: null,
          sortKey: "a0",
          createdAt: EDITED_AT,
          updatedAt: EDITED_AT,
          updatedBy: "user_other",
          deletedAt: null,
        },
        expect.objectContaining({ id: third.id, displayId: "TSK-3", parentTaskId: first.id }),
      ],
    });
  });

  it("所属していないチームなら、404 を返す", async () => {
    const workspaceId = await createWorkspace(["user_other"]);
    await insertTask(workspaceId);

    const res = await requestAs(app, "user_me", tasksPath(workspaceId));

    expect(res.status).toBe(404);
  });
});

describe("POST /api/workspaces/:workspaceId/tasks", () => {
  it("タスクを作り、初期値と番号を入れて返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const id = crypto.randomUUID();

    const res = await create("user_me", workspaceId, { id, title: "  設計  ", sortKey: "a5" });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      tasks: [
        {
          id,
          displayId: "TSK-1",
          title: "設計",
          status: "todo",
          priority: "none",
          assigneeId: null,
          dueDate: null,
          estimate: null,
          parentTaskId: null,
          sortKey: "a5",
          createdAt: EDITED_AT,
          updatedAt: EDITED_AT,
          updatedBy: "user_me",
          deletedAt: null,
        },
      ],
    });
    expect(await taskOf(id)).toMatchObject({ createdBy: "user_me" });
  });

  it("番号はチームごとに 1 から振り、接頭辞を変えても振った ID は変えない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const otherWorkspaceId = await createWorkspace(["user_me"]);
    await createTask(workspaceId);
    await db.update(workspaces).set({ idPrefix: "DEV" }).where(eq(workspaces.id, workspaceId));
    await createTask(workspaceId);
    await createTask(otherWorkspaceId);

    const res = await requestAs(app, "user_me", tasksPath(workspaceId));

    expect((await tasksOf(res)).map(({ displayId }) => displayId)).toEqual(["TSK-1", "DEV-2"]);
  });

  it("作成日時が未来なら、受け付けた時刻にする", async () => {
    const workspaceId = await createWorkspace(["user_me"]);

    const task = await createTask(workspaceId, {
      createdAt: new Date(Date.now() + HOUR).toISOString(),
    });

    expect(Date.parse(task.createdAt)).toBeLessThan(Date.now() + HOUR / 2);
    expect(task.updatedAt).toBe(task.createdAt);
  });

  it("同じ ID で再送されたら、作り直さずに保存済みのタスクを返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const id = crypto.randomUUID();
    const created = await createTask(workspaceId, { id, title: "設計" });

    const res = await create("user_me", workspaceId, { id, title: "別の名前" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ tasks: [created] });
    expect((await createTask(workspaceId)).displayId).toBe("TSK-2");
  });

  it("削除済みのタスクの ID で再送されたら、削除した時刻の入った行を返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId, { deletedAt: new Date(LATER) });

    const res = await create("user_me", workspaceId, { id: task.id });

    expect(await res.json()).toMatchObject({ tasks: [{ id: task.id, deletedAt: LATER }] });
  });

  it("別のチームにある ID なら、409 を返し、そのタスクの中身を返さない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(await createWorkspace(["user_other"]));

    const res = await create("user_me", workspaceId, { id: task.id });

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "TASK_ID_TAKEN" });
  });

  it("孫タスクまで作れ、その下には 400 を返して作らない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const parent = await createTask(workspaceId);
    const child = await createTask(workspaceId, { parentTaskId: parent.id });
    const grandchild = await createTask(workspaceId, { parentTaskId: child.id });

    const res = await create("user_me", workspaceId, { parentTaskId: grandchild.id });

    expect(grandchild.parentTaskId).toBe(child.id);
    expect(res.status).toBe(400);
    expect(await db.select().from(tasks)).toHaveLength(3);
  });

  it("削除された親に足した子は、最上位に置く", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const parent = await insertTask(workspaceId, { deletedAt: new Date() });

    const task = await createTask(workspaceId, { parentTaskId: parent.id });

    expect(task.parentTaskId).toBeNull();
  });

  it.each([
    ["存在しない", async () => crypto.randomUUID()],
    ["別のチームのタスクの", async () => (await insertTask(await createWorkspace(["user_me"]))).id],
  ])("%s親を指定すると、400 を返して作らない", async (_, parentIdOf) => {
    const workspaceId = await createWorkspace(["user_me"]);
    const parentTaskId = await parentIdOf();

    const res = await create("user_me", workspaceId, { parentTaskId });

    expect(res.status).toBe(400);
    expect(await db.select().from(tasks).where(eq(tasks.workspaceId, workspaceId))).toEqual([]);
  });

  it.each([
    ["ID が UUID でない", { id: "task-1" }],
    ["タスク名が空白だけ", { title: "   " }],
    ["タスク名が 201 文字", { title: "あ".repeat(201) }],
    ["並びの値が空", { sortKey: "" }],
    ["並びの値の形が違う", { sortKey: "zz" }],
    ["並びの値が 0 で終わる", { sortKey: "a10" }],
    ["並びの値が 1001 文字", { sortKey: `a0${"V".repeat(999)}` }],
    ["作成日時が日時でない", { createdAt: "2026-12-01" }],
  ])("%s なら、400 を返して作らない", async (_, body) => {
    const workspaceId = await createWorkspace(["user_me"]);

    const res = await create("user_me", workspaceId, body);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Bad Request" });
    expect(await db.select().from(tasks)).toEqual([]);
  });

  it("タスク名は 200 文字まで、並びの値は 1000 文字まで作れる", async () => {
    const workspaceId = await createWorkspace(["user_me"]);

    const res = await create("user_me", workspaceId, {
      title: "あ".repeat(200),
      sortKey: `a0${"V".repeat(998)}`,
    });

    expect(res.status).toBe(201);
  });

  it("所属していないチームなら、404 を返して作らない", async () => {
    const workspaceId = await createWorkspace(["user_other"]);

    const res = await create("user_me", workspaceId);

    expect(res.status).toBe(404);
    expect(await db.select().from(tasks)).toEqual([]);
  });

  it("2 件を同時に作っても、番号は重ならない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);

    const results = await runWithWritesBlocked(db, tasks, 2, () =>
      Promise.all([create("user_me", workspaceId), create("user_me", workspaceId)]),
    );

    const created = (await Promise.all(results.map(tasksOf))).flat();
    expect(created.map(({ displayId }) => displayId).toSorted()).toEqual(["TSK-1", "TSK-2"]);
  });
});

describe("PATCH /api/workspaces/:workspaceId/tasks/:taskId", () => {
  it("送られた項目だけを変え、更新日時と更新者を変える", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const task = await insertTask(workspaceId, { title: "設計" });

    const res = await update("user_me", workspaceId, task.id, {
      status: "done",
      priority: "urgent",
      assigneeId: "user_other",
      dueDate: "2026-12-31",
      estimate: 0.5,
      updatedAt: LATER,
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      tasks: [
        expect.objectContaining({
          id: task.id,
          title: "設計",
          status: "done",
          priority: "urgent",
          assigneeId: "user_other",
          dueDate: "2026-12-31",
          estimate: 0.5,
          updatedAt: LATER,
          updatedBy: "user_me",
        }),
      ],
    });
  });

  it("値を未設定に戻せる", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId, {
      assigneeId: "user_me",
      dueDate: "2026-12-31",
      estimate: 3,
    });

    await update("user_me", workspaceId, task.id, {
      assigneeId: null,
      dueDate: null,
      estimate: null,
      updatedAt: LATER,
    });

    expect(await taskOf(task.id)).toMatchObject({
      assigneeId: null,
      dueDate: null,
      estimate: null,
    });
  });

  it("先に編集した変更が後から届いたら、値は変えるが、更新日時と更新者は戻さない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId, { updatedAt: new Date(LATER) });

    await update("user_me", workspaceId, task.id, { title: "新しい名前", updatedAt: EDITED_AT });

    expect(await taskOf(task.id)).toMatchObject({
      title: "新しい名前",
      updatedAt: new Date(LATER),
      updatedBy: "user_other",
    });
  });

  it("更新日時が未来なら、受け付けた時刻にする", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId);

    await update("user_me", workspaceId, task.id, {
      title: "新しい名前",
      updatedAt: new Date(Date.now() + HOUR).toISOString(),
    });

    expect((await taskOf(task.id)).updatedAt.getTime()).toBeLessThan(Date.now() + HOUR / 2);
  });

  it("メンバーでない人を担当者にする変更は、未割当にする", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId, { assigneeId: "user_me" });

    const res = await update("user_me", workspaceId, task.id, {
      assigneeId: "user_gone",
      updatedAt: LATER,
    });

    expect(await res.json()).toMatchObject({ tasks: [{ assigneeId: null }] });
  });

  it("削除済みのタスクなら、変えずに削除した時刻の入った行を返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId, { deletedAt: new Date(LATER) });

    const res = await update("user_me", workspaceId, task.id, {
      title: "新しい名前",
      updatedAt: LATER,
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      tasks: [{ title: "既存のタスク", deletedAt: LATER }],
    });
    expect(await taskOf(task.id)).toMatchObject({ title: "既存のタスク", updatedBy: "user_other" });
  });

  it.each([
    ["存在しない", async () => crypto.randomUUID()],
    ["別のチームの", async () => (await insertTask(await createWorkspace(["user_me"]))).id],
    ["ID が UUID でない", async () => "task-1"],
  ])("%sタスクなら、404 を返す", async (_, taskIdOf) => {
    const workspaceId = await createWorkspace(["user_me"]);
    const taskId = await taskIdOf();

    const res = await update("user_me", workspaceId, taskId, {
      title: "新しい名前",
      updatedAt: LATER,
    });

    expect(res.status).toBe(404);
  });

  it.each([1, 999, 0.5])("工数は %s を受け付ける", async (estimate) => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId);

    await update("user_me", workspaceId, task.id, { estimate, updatedAt: LATER });

    expect((await taskOf(task.id)).estimate).toBe(estimate);
  });

  it.each([
    ["何も変えない", {}],
    ["タスク名が空白だけ", { title: " " }],
    ["状態が決まった値でない", { status: "doing" }],
    ["優先度が決まった値でない", { priority: "critical" }],
    ["担当者が空文字", { assigneeId: "" }],
    ["期限が存在しない日付", { dueDate: "2026-02-31" }],
    ["期限の形が違う", { dueDate: "2026/12/31" }],
    ["工数が 0", { estimate: 0 }],
    ["工数が 1.5", { estimate: 1.5 }],
    ["工数が 1000", { estimate: 1000 }],
    ["工数が文字列", { estimate: "1" }],
  ])("%s なら、400 を返して変えない", async (_, body) => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId);

    const res = await update("user_me", workspaceId, task.id, { ...body, updatedAt: LATER });

    expect(res.status).toBe(400);
    expect(await taskOf(task.id)).toEqual(task);
  });

  it("更新日時がなければ、400 を返して変えない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId);

    const res = await update("user_me", workspaceId, task.id, { title: "新しい名前" });

    expect(res.status).toBe(400);
  });

  it("担当者にする変更と除名が同時に届いても、担当は残らない", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const task = await insertTask(workspaceId);

    await runWithWritesBlocked(db, tasks, 2, () =>
      Promise.all([
        update("user_me", workspaceId, task.id, { assigneeId: "user_other", updatedAt: LATER }),
        requestAs(app, "user_me", `/workspaces/${workspaceId}/members/user_other`, {
          method: "DELETE",
        }),
      ]),
    );

    expect((await taskOf(task.id)).assigneeId).toBeNull();
  });
});

describe("DELETE /api/workspaces/:workspaceId/tasks/:taskId", () => {
  it("論理削除し、直下の子だけを最上位へ移す。子の更新日時と更新者は変えない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const parent = await insertTask(workspaceId);
    const child = await insertTask(workspaceId, { parentTaskId: parent.id });
    const grandchild = await insertTask(workspaceId, { parentTaskId: child.id });

    const res = await remove("user_me", workspaceId, parent.id);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      tasks: [
        expect.objectContaining({ id: parent.id, deletedAt: expect.any(String) }),
        expect.objectContaining({
          id: child.id,
          parentTaskId: null,
          updatedAt: EDITED_AT,
          updatedBy: "user_other",
          deletedAt: null,
        }),
      ],
    });
    expect((await taskOf(grandchild.id)).parentTaskId).toBe(child.id);
    const listed = await tasksOf(await requestAs(app, "user_me", tasksPath(workspaceId)));
    expect(listed.map(({ id }) => id)).toEqual([child.id, grandchild.id]);
  });

  it("削除済みのタスクなら、何もせずに削除した時刻の入った行を返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const task = await insertTask(workspaceId, { deletedAt: new Date(LATER) });

    const res = await remove("user_me", workspaceId, task.id);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ tasks: [{ id: task.id, deletedAt: LATER }] });
  });

  it.each([
    ["存在しない", async () => crypto.randomUUID()],
    ["別のチームの", async () => (await insertTask(await createWorkspace(["user_me"]))).id],
    ["ID が UUID でない", async () => "task-1"],
  ])("%sタスクなら、404 を返す", async (_, taskIdOf) => {
    const workspaceId = await createWorkspace(["user_me"]);
    const taskId = await taskIdOf();

    const res = await remove("user_me", workspaceId, taskId);

    expect(res.status).toBe(404);
  });

  it("所属していないチームなら、404 を返して消さない", async () => {
    const workspaceId = await createWorkspace(["user_other"]);
    const task = await insertTask(workspaceId);

    const res = await remove("user_me", workspaceId, task.id);

    expect(res.status).toBe(404);
    expect((await taskOf(task.id)).deletedAt).toBeNull();
  });
});

describe("変更の通知", () => {
  it("作成・更新・削除を、チームのメンバーだけに知らせる", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    await createWorkspace(["user_outside"]);
    const received = recordMessages(hub, ["user_me", "user_other", "user_outside"]);
    const changed = { type: "changed", workspaceId, target: "tasks" };

    const task = await createTask(workspaceId);
    expect(received).toEqual({ user_me: [changed], user_other: [changed], user_outside: [] });
    await update("user_me", workspaceId, task.id, { title: "変更", updatedAt: LATER });
    expect(received.user_other).toEqual([changed, changed]);
    await remove("user_me", workspaceId, task.id);

    expect(received).toEqual({
      user_me: [changed, changed, changed],
      user_other: [changed, changed, changed],
      user_outside: [],
    });
  });

  it("作成済みのタスクの再送と、削除済みのタスクの更新・削除では知らせない", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const existing = await insertTask(workspaceId);
    const deleted = await insertTask(workspaceId, { deletedAt: new Date(LATER) });
    const received = recordMessages(hub, ["user_me", "user_other"]);

    expect((await create("user_me", workspaceId, { id: existing.id })).status).toBe(200);
    const body = { title: "変更", updatedAt: LATER };
    expect((await update("user_me", workspaceId, deleted.id, body)).status).toBe(200);
    expect((await remove("user_me", workspaceId, deleted.id)).status).toBe(200);

    expect(received).toEqual({ user_me: [], user_other: [] });
  });

  it("断った変更では知らせない", async () => {
    const workspaceId = await createWorkspace(["user_other"]);
    const task = await insertTask(workspaceId);
    const received = recordMessages(hub, ["user_other"]);

    const body = { title: "変更", updatedAt: LATER };
    expect((await update("user_me", workspaceId, task.id, body)).status).toBe(404);
    expect((await remove("user_other", workspaceId, crypto.randomUUID())).status).toBe(404);

    expect(received).toEqual({ user_other: [] });
  });
});
