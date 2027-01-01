import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { lockWorkspace } from "../db/locks.ts";
import { workspaceInvitations, workspaceMembers, workspaces } from "../db/schema.ts";
import { hashEmail } from "../invitations/email.ts";
import { createRateLimiter, RATE_LIMITS } from "../rateLimit.ts";
import { createHub } from "../realtime/hub.ts";
import { createTestApp, requestAs, TEST_INVITATION_EMAIL_KEY } from "../testing/app.ts";
import { runWithWritesBlocked, waitForLockWaiters } from "../testing/concurrency.ts";
import { useTestDatabase } from "../testing/database.ts";
import { recordMessages } from "../testing/realtime.ts";
import { createFakeUserDirectory } from "../testing/users.ts";

const db = useTestDatabase();
const hub = createHub();
const app = createTestApp(db, {
  hub,
  users: createFakeUserDirectory({
    user_invited: { name: "招待", imageUrl: null, verifiedEmails: ["invited@example.com"] },
  }),
});

const workspaceColumnsForTest = { name: workspaces.name, idPrefix: workspaces.idPrefix };

const createWorkspace = async (name: string, memberIds: string[]) => {
  const [workspace] = await db.insert(workspaces).values({ name, idPrefix: "TSK" }).returning();
  for (const userId of memberIds) {
    await db.insert(workspaceMembers).values({ workspaceId: workspace.id, userId });
  }
  return workspace;
};

describe("GET /api/workspaces", () => {
  it("ログインしていなければ、401 を返す", async () => {
    expect((await requestAs(app, undefined, "/workspaces")).status).toBe(401);
  });

  it("所属しているチームだけを、参加した順に返す", async () => {
    const later = await createWorkspace("あとで参加", []);
    const earlier = await createWorkspace("先に参加", ["user_me"]);
    await db.insert(workspaceMembers).values({ workspaceId: later.id, userId: "user_me" });
    await createWorkspace("他人のチーム", ["user_other"]);

    const res = await requestAs(app, "user_me", "/workspaces");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      workspaces: [
        { id: earlier.id, name: "先に参加", idPrefix: "TSK" },
        { id: later.id, name: "あとで参加", idPrefix: "TSK" },
      ],
    });
  });

  it("参加した時刻が同じなら、チーム ID の順に返す", async () => {
    const joinedAt = new Date("2026-12-01T00:00:00Z");
    const first = await createWorkspace("1", []);
    const second = await createWorkspace("2", []);
    await db.insert(workspaceMembers).values([
      { workspaceId: second.id, userId: "user_me", joinedAt },
      { workspaceId: first.id, userId: "user_me", joinedAt },
    ]);

    const res = await requestAs(app, "user_me", "/workspaces");
    const body = (await res.json()) as { workspaces: { id: string }[] };

    expect(body.workspaces.map(({ id }) => id)).toEqual([first.id, second.id]);
  });

  it("所属がなければ、空の一覧を返す", async () => {
    const res = await requestAs(app, "user_me", "/workspaces");

    expect(await res.json()).toEqual({ workspaces: [] });
  });
});

describe("POST /api/workspaces", () => {
  const create = (userId: string, body: unknown) =>
    requestAs(app, userId, "/workspaces", { method: "POST", body });

  it("チームを作り、作った人を所属に入れる", async () => {
    const res = await create("user_me", { name: "  開発チーム  ", idPrefix: "DEV" });

    expect(res.status).toBe(201);
    const workspace = (await res.json()) as { id: string };
    expect(workspace).toEqual({ id: expect.any(String), name: "開発チーム", idPrefix: "DEV" });
    expect(await db.select().from(workspaceMembers)).toEqual([
      { workspaceId: workspace.id, userId: "user_me", joinedAt: expect.any(Date) },
    ]);
  });

  it("ログインしていなければ、401 を返す", async () => {
    const res = await requestAs(app, undefined, "/workspaces", {
      method: "POST",
      body: { name: "開発チーム", idPrefix: "DEV" },
    });

    expect(res.status).toBe(401);
    expect(await db.select().from(workspaces)).toEqual([]);
  });

  it.each([
    ["チーム名が空白だけ", { name: "   ", idPrefix: "DEV" }],
    ["チーム名が 51 文字", { name: "あ".repeat(51), idPrefix: "DEV" }],
    ["接頭辞が 1 文字", { name: "開発チーム", idPrefix: "D" }],
    ["接頭辞が 6 文字", { name: "開発チーム", idPrefix: "DEVOPS" }],
    ["接頭辞に小文字がある", { name: "開発チーム", idPrefix: "Dev" }],
    ["接頭辞に数字がある", { name: "開発チーム", idPrefix: "DE1" }],
    ["接頭辞がない", { name: "開発チーム" }],
  ])("%s なら、400 を返して作らない", async (_, body) => {
    const res = await create("user_me", body);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Bad Request" });
    expect(await db.select().from(workspaces)).toEqual([]);
  });

  it("チーム名は 50 文字まで、接頭辞は 2〜5 文字まで作れる", async () => {
    expect((await create("user_me", { name: "あ".repeat(50), idPrefix: "AB" })).status).toBe(201);
    expect((await create("user_me", { name: "開発", idPrefix: "ABCDE" })).status).toBe(201);
  });

  it("所属が 20 チームに達していたら、409 を返して作らない", async () => {
    for (let i = 0; i < 20; i++) {
      await createWorkspace(`チーム${i}`, ["user_me"]);
    }

    const res = await create("user_me", { name: "21 個目", idPrefix: "TSK" });

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "WORKSPACE_LIMIT_REACHED" });
    expect(await db.select().from(workspaces)).toHaveLength(20);
  });

  it("所属が 19 チームのときに同時に作っても、20 チームを超えない", async () => {
    for (let i = 0; i < 19; i++) {
      await createWorkspace(`チーム${i}`, ["user_me"]);
    }

    const results = await runWithWritesBlocked(db, workspaceMembers, 3, () =>
      Promise.all(
        Array.from({ length: 3 }, () => create("user_me", { name: "同時", idPrefix: "TSK" })),
      ),
    );

    expect(results.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([201, 409, 409]);
    expect(await db.select().from(workspaceMembers)).toHaveLength(20);
  });
});

describe("PATCH /api/workspaces/:workspaceId", () => {
  const update = (userId: string, workspaceId: string, body: unknown) =>
    requestAs(app, userId, `/workspaces/${workspaceId}`, { method: "PATCH", body });

  it("チーム名と接頭辞を変える", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me"]);

    const res = await update("user_me", workspace.id, { name: " 新しい名前 ", idPrefix: "NEW" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: workspace.id, name: "新しい名前", idPrefix: "NEW" });
    const [saved] = await db.select().from(workspaces);
    expect(saved.updatedAt.getTime()).toBeGreaterThan(workspace.updatedAt.getTime());
  });

  it.each([
    [{ name: "新しい名前" }, { name: "新しい名前", idPrefix: "TSK" }],
    [{ idPrefix: "NEW" }, { name: "開発チーム", idPrefix: "NEW" }],
  ])("片方だけを変えられる（%o）", async (body, expected) => {
    const workspace = await createWorkspace("開発チーム", ["user_me"]);

    const res = await update("user_me", workspace.id, body);

    expect(await res.json()).toEqual({ id: workspace.id, ...expected });
  });

  it.each([
    ["何も指定しない", {}],
    ["チーム名が空白だけ", { name: " " }],
    ["接頭辞が英大文字でない", { idPrefix: "new" }],
  ])("%s なら、400 を返して変えない", async (_, body) => {
    const workspace = await createWorkspace("開発チーム", ["user_me"]);

    const res = await update("user_me", workspace.id, body);

    expect(res.status).toBe(400);
    expect(await db.select(workspaceColumnsForTest).from(workspaces)).toEqual([
      { name: "開発チーム", idPrefix: "TSK" },
    ]);
  });

  it("所属していないチームなら、404 を返して変えない", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_other"]);

    const res = await update("user_me", workspace.id, { name: "乗っ取り" });

    expect(res.status).toBe(404);
    expect(await db.select(workspaceColumnsForTest).from(workspaces)).toEqual([
      { name: "開発チーム", idPrefix: "TSK" },
    ]);
  });
});

const remove = (userId: string, workspaceId: string, body: unknown) =>
  requestAs(app, userId, `/workspaces/${workspaceId}`, { method: "DELETE", body });

describe("DELETE /api/workspaces/:workspaceId", () => {
  it("入力したチーム名が一致すれば、チームを消す", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me", "user_other"]);

    const res = await remove("user_me", workspace.id, { name: " 開発チーム " });

    expect(res.status).toBe(204);
    expect(await db.select().from(workspaces)).toEqual([]);
    expect(await db.select().from(workspaceMembers)).toEqual([]);
  });

  it("入力したチーム名が違えば、409 を返して消さない", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me"]);

    const res = await remove("user_me", workspace.id, { name: "開発" });

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "WORKSPACE_NAME_MISMATCH" });
    expect(await db.select().from(workspaces)).toHaveLength(1);
  });

  it("チーム名を入力しなければ、400 を返して消さない", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me"]);

    const res = await remove("user_me", workspace.id, { name: "" });

    expect(res.status).toBe(400);
    expect(await db.select().from(workspaces)).toHaveLength(1);
  });

  it("所属していないチームなら、名前が合っていても 404 を返して消さない", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_other"]);

    const res = await remove("user_me", workspace.id, { name: "開発チーム" });

    expect(res.status).toBe(404);
    expect(await db.select().from(workspaces)).toHaveLength(1);
  });

  it("所属を確かめた直後に除名されたら、404 を返して消さない", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me", "user_other"]);

    const deleting = await db.transaction(async (tx) => {
      await lockWorkspace(tx, workspace.id);
      const response = remove("user_me", workspace.id, { name: "開発チーム" });
      await waitForLockWaiters(db, 1);
      await tx.delete(workspaceMembers).where(eq(workspaceMembers.userId, "user_me"));
      return { response };
    });

    expect((await deleting.response).status).toBe(404);
    expect(await db.select().from(workspaces)).toHaveLength(1);
  });

  it("2 回同時に消したら、2 回目は 404 を返す", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me", "user_other"]);

    const results = await runWithWritesBlocked(db, workspaces, 2, () =>
      Promise.all(
        ["user_me", "user_other"].map((userId) =>
          remove(userId, workspace.id, { name: "開発チーム" }),
        ),
      ),
    );

    expect(results.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([204, 404]);
  });
});

describe("POST /api/workspaces の回数制限", () => {
  const createLimitedApp = () =>
    createTestApp(db, {
      rateLimiters: {
        workspaceCreation: createRateLimiter(RATE_LIMITS.workspaceCreation),
        invitation: { attempt: () => true },
      },
    });

  const create = (target: ReturnType<typeof createTestApp>, userId: string, body: unknown) =>
    requestAs(target, userId, "/workspaces", { method: "POST", body });

  it("1 人あたり 1 時間に 5 回まで作れ、6 回目は 429 を返して作らない", async () => {
    const limitedApp = createLimitedApp();
    const body = { name: "開発チーム", idPrefix: "TSK" };

    for (let i = 0; i < 5; i++) {
      expect((await create(limitedApp, "user_me", body)).status).toBe(201);
    }
    const res = await create(limitedApp, "user_me", body);

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "Too Many Requests" });
    expect(await db.select().from(workspaces)).toHaveLength(5);
    expect((await create(limitedApp, "user_other", body)).status).toBe(201);
  });

  it("形式が違う入力は数えず、所属の上限で断られた回は数える", async () => {
    const limitedApp = createLimitedApp();
    for (let i = 0; i < 20; i++) {
      await createWorkspace(`チーム${i}`, ["user_me"]);
    }

    for (let i = 0; i < 5; i++) {
      expect((await create(limitedApp, "user_me", { name: "" })).status).toBe(400);
    }
    for (let i = 0; i < 5; i++) {
      expect((await create(limitedApp, "user_me", { name: "開発", idPrefix: "TSK" })).status).toBe(
        409,
      );
    }
    expect((await create(limitedApp, "user_me", { name: "開発", idPrefix: "TSK" })).status).toBe(
      429,
    );
  });
});

describe("変更の通知", () => {
  it("作成を、作った本人だけに知らせる", async () => {
    const received = recordMessages(hub, ["user_me", "user_other"]);

    const res = await requestAs(app, "user_me", "/workspaces", {
      method: "POST",
      body: { name: "開発チーム", idPrefix: "TSK" },
    });

    const { id } = (await res.json()) as { id: string };
    expect(received).toEqual({
      user_me: [{ type: "changed", workspaceId: id, target: "workspaces" }],
      user_other: [],
    });
  });

  it("名前の変更と削除を、チームのメンバーだけに知らせる", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me", "user_other"]);
    const received = recordMessages(hub, ["user_me", "user_other", "user_outside"]);
    const changed = { type: "changed", workspaceId: workspace.id, target: "workspaces" };

    await requestAs(app, "user_me", `/workspaces/${workspace.id}`, {
      method: "PATCH",
      body: { name: "制作チーム" },
    });
    expect(received).toEqual({ user_me: [changed], user_other: [changed], user_outside: [] });
    expect((await remove("user_me", workspace.id, { name: "制作チーム" })).status).toBe(204);

    expect(received).toEqual({
      user_me: [changed, changed],
      user_other: [changed, changed],
      user_outside: [],
    });
  });

  it("名前が違って消さなかったときは知らせない", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me"]);
    const received = recordMessages(hub, ["user_me"]);

    await remove("user_me", workspace.id, { name: "開発" });

    expect(received).toEqual({ user_me: [] });
  });

  it("削除の直前に参加した人にも、削除を知らせる", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_me"]);
    const [invitation] = await db
      .insert(workspaceInvitations)
      .values({
        workspaceId: workspace.id,
        emailHmac: hashEmail(TEST_INVITATION_EMAIL_KEY, "invited@example.com"),
        emailMasked: "in***@example.com",
        invitedBy: "user_me",
        expiresAt: new Date(Date.now() + 60_000),
      })
      .returning();
    const received = recordMessages(hub, ["user_me", "user_invited"]);

    // 参加がチームの行をロックしてから、削除を始める
    const [accepted, deleted] = await runWithWritesBlocked(db, workspaceMembers, 2, async () => {
      const accepting = requestAs(app, "user_invited", `/invitations/${invitation.id}/accept`, {
        method: "POST",
      });
      await waitForLockWaiters(db, 1);
      return Promise.all([accepting, remove("user_me", workspace.id, { name: "開発チーム" })]);
    });

    expect([accepted.status, deleted.status]).toEqual([200, 204]);
    // 本人に届くのは、参加の通知と削除の通知
    expect(
      received.user_invited.filter(
        (message) => message.type === "changed" && message.target === "workspaces",
      ),
    ).toHaveLength(2);
  });
});
