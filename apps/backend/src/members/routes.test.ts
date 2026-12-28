import { describe, expect, it } from "vitest";
import { tasks, workspaceInvitations, workspaceMembers, workspaces } from "../db/schema.ts";
import { createHub } from "../realtime/hub.ts";
import { createTestApp, requestAs } from "../testing/app.ts";
import { runWithWritesBlocked } from "../testing/concurrency.ts";
import { useTestDatabase } from "../testing/database.ts";
import { recordMessages } from "../testing/realtime.ts";
import { createFakeUserDirectory } from "../testing/users.ts";

const db = useTestDatabase();
const hub = createHub();
const app = createTestApp(db, {
  hub,
  users: createFakeUserDirectory({
    user_me: { name: "わたし", imageUrl: "https://img.example.com/me" },
    user_other: { name: "ほか", imageUrl: "https://img.example.com/other" },
  }),
});

const DAY = 24 * 60 * 60 * 1000;

const createWorkspace = async (memberIds: string[]) => {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: "開発チーム", idPrefix: "TSK" })
    .returning();
  await db.insert(workspaceMembers).values(
    memberIds.map((userId, i) => ({
      workspaceId: workspace.id,
      userId,
      joinedAt: new Date(Date.UTC(2026, 11, 1 + i)),
    })),
  );
  return workspace.id;
};

const insertInvitation = async (
  workspaceId: string,
  values: { emailHmac: string; invitedBy: string; expiresAt: Date },
) => {
  const [invitation] = await db
    .insert(workspaceInvitations)
    .values({ workspaceId, emailMasked: "ta***@example.com", ...values })
    .returning();
  return invitation;
};

const memberIdsOf = async () =>
  (await db.select({ userId: workspaceMembers.userId }).from(workspaceMembers))
    .map(({ userId }) => userId)
    .toSorted();

const remove = (userId: string, workspaceId: string, targetId: string) =>
  requestAs(app, userId, `/workspaces/${workspaceId}/members/${targetId}`, { method: "DELETE" });

describe("GET /api/workspaces/:workspaceId/members", () => {
  it("メンバー、期限内の招待、使っている枠の数を返す", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other", "user_deleted"]);
    const expiresAt = new Date(Date.now() + 7 * DAY);
    const invitation = await insertInvitation(workspaceId, {
      emailHmac: "a",
      invitedBy: "user_me",
      expiresAt,
    });
    await insertInvitation(workspaceId, {
      emailHmac: "b",
      invitedBy: "user_me",
      expiresAt: new Date(Date.now() - 1000),
    });

    const res = await requestAs(app, "user_me", `/workspaces/${workspaceId}/members`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      members: [
        {
          userId: "user_me",
          name: "わたし",
          imageUrl: "https://img.example.com/me",
          joinedAt: "2026-12-01T00:00:00.000Z",
        },
        {
          userId: "user_other",
          name: "ほか",
          imageUrl: "https://img.example.com/other",
          joinedAt: "2026-12-02T00:00:00.000Z",
        },
        {
          userId: "user_deleted",
          name: null,
          imageUrl: null,
          joinedAt: "2026-12-03T00:00:00.000Z",
        },
      ],
      invitations: [
        {
          id: invitation.id,
          emailMasked: "ta***@example.com",
          expiresAt: expiresAt.toISOString(),
          invitedBy: { userId: "user_me", name: "わたし", imageUrl: "https://img.example.com/me" },
        },
      ],
      seats: { used: 4, limit: 10 },
    });
  });

  it("招待した人がチームを抜けていても、その人の名前を返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    await insertInvitation(workspaceId, {
      emailHmac: "a",
      invitedBy: "user_other",
      expiresAt: new Date(Date.now() + DAY),
    });

    const res = await requestAs(app, "user_me", `/workspaces/${workspaceId}/members`);

    expect(await res.json()).toMatchObject({
      invitations: [
        {
          invitedBy: {
            userId: "user_other",
            name: "ほか",
            imageUrl: "https://img.example.com/other",
          },
        },
      ],
    });
  });

  it("所属していないチームなら、404 を返す", async () => {
    const workspaceId = await createWorkspace(["user_other"]);

    const res = await requestAs(app, "user_me", `/workspaces/${workspaceId}/members`);

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/workspaces/:workspaceId/members/:userId", () => {
  it("自分を指定すると、チームから抜ける", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);

    const res = await remove("user_me", workspaceId, "user_me");

    expect(res.status).toBe(204);
    expect(await memberIdsOf()).toEqual(["user_other"]);
  });

  it("他の人を指定すると、その人をチームから外す", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);

    const res = await remove("user_me", workspaceId, "user_other");

    expect(res.status).toBe(204);
    expect(await memberIdsOf()).toEqual(["user_me"]);
  });

  it("抜けた人の担当を未割当に戻し、更新日時と更新者は変えない", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const updatedAt = new Date(Date.UTC(2026, 11, 1));
    const task = {
      workspaceId,
      numberPrefix: "TSK",
      title: "設計",
      status: "todo",
      priority: "none",
      sortKey: "a0",
      createdAt: updatedAt,
      updatedAt,
      createdBy: "user_me",
      updatedBy: "user_me",
    } as const;
    await db.insert(tasks).values([
      { ...task, id: crypto.randomUUID(), number: 1, assigneeId: "user_other" },
      { ...task, id: crypto.randomUUID(), number: 2, assigneeId: "user_me" },
    ]);

    await remove("user_me", workspaceId, "user_other");

    expect(
      (
        await db
          .select({
            assigneeId: tasks.assigneeId,
            updatedAt: tasks.updatedAt,
            updatedBy: tasks.updatedBy,
          })
          .from(tasks)
      ).toSorted((a, b) => (a.assigneeId ?? "").localeCompare(b.assigneeId ?? "")),
    ).toEqual([
      { assigneeId: null, updatedAt, updatedBy: "user_me" },
      { assigneeId: "user_me", updatedAt, updatedBy: "user_me" },
    ]);
  });

  it("最後の 1 人なら、409 を返して抜けさせない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);

    const res = await remove("user_me", workspaceId, "user_me");

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "LAST_MEMBER" });
    expect(await memberIdsOf()).toEqual(["user_me"]);
  });

  it("所属していない人を指定すると、404 を返す", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);

    const res = await remove("user_me", workspaceId, "user_stranger");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
    expect(await memberIdsOf()).toEqual(["user_me", "user_other"]);
  });

  it("所属していないチームなら、404 を返して外さない", async () => {
    const workspaceId = await createWorkspace(["user_other", "user_third"]);

    const res = await remove("user_me", workspaceId, "user_other");

    expect(res.status).toBe(404);
    expect(await memberIdsOf()).toEqual(["user_other", "user_third"]);
  });

  it("2 人が同時に抜けても、最後の 1 人は残る", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);

    const results = await runWithWritesBlocked(db, workspaceMembers, 2, () =>
      Promise.all([
        remove("user_me", workspaceId, "user_me"),
        remove("user_other", workspaceId, "user_other"),
      ]),
    );

    expect(results.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([204, 409]);
    expect(await memberIdsOf()).toHaveLength(1);
  });
});

describe("変更の通知", () => {
  it.each([
    ["除名", "user_me"],
    ["脱退", "user_other"],
  ])(
    "%sを、残った人にはタスクとメンバー、抜けた人にはチームの変更として知らせる",
    async (_, userId) => {
      const workspaceId = await createWorkspace(["user_me", "user_other"]);
      const received = recordMessages(hub, ["user_me", "user_other", "user_outside"]);

      expect((await remove(userId, workspaceId, "user_other")).status).toBe(204);

      expect(received).toEqual({
        user_me: [
          { type: "changed", workspaceId, target: "tasks" },
          { type: "changed", workspaceId, target: "members" },
        ],
        user_other: [{ type: "changed", workspaceId, target: "workspaces" }],
        user_outside: [],
      });
    },
  );

  it("最後の 1 人の脱退を断ったときは知らせない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const received = recordMessages(hub, ["user_me"]);

    expect((await remove("user_me", workspaceId, "user_me")).status).toBe(409);

    expect(received).toEqual({ user_me: [] });
  });
});
