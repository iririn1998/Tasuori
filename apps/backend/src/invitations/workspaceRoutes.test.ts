import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { workspaceInvitations, workspaceMembers, workspaces } from "../db/schema.ts";
import { createRateLimiter, RATE_LIMITS } from "../rateLimit.ts";
import { createHub } from "../realtime/hub.ts";
import { createTestApp, requestAs, TEST_INVITATION_EMAIL_KEY } from "../testing/app.ts";
import { runWithWritesBlocked } from "../testing/concurrency.ts";
import { useTestDatabase } from "../testing/database.ts";
import { recordMessages } from "../testing/realtime.ts";
import { createFakeUserDirectory } from "../testing/users.ts";
import { deleteExpiredInvitations } from "./cleanup.ts";
import { hashEmail } from "./email.ts";

const db = useTestDatabase();
const hub = createHub();
const app = createTestApp(db, {
  hub,
  users: createFakeUserDirectory({
    user_me: { name: "わたし", imageUrl: null, verifiedEmails: ["me@example.com"] },
    user_other: { name: "ほか", imageUrl: null, verifiedEmails: ["Other@Example.com"] },
    user_outside: { name: "外", imageUrl: null, verifiedEmails: ["outside@example.com"] },
  }),
});

const DAY = 24 * 60 * 60 * 1000;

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

const insertInvitation = async (workspaceId: string, email: string, expiresAt: Date) => {
  const [invitation] = await db
    .insert(workspaceInvitations)
    .values({
      workspaceId,
      emailHmac: hashEmail(TEST_INVITATION_EMAIL_KEY, email),
      emailMasked: "***@example.com",
      invitedBy: "user_me",
      expiresAt,
    })
    .returning();
  return invitation;
};

const invite = (userId: string, workspaceId: string, body: unknown) =>
  requestAs(app, userId, `/workspaces/${workspaceId}/invitations`, { method: "POST", body });

describe("POST /api/workspaces/:workspaceId/invitations", () => {
  it("メールアドレスのハッシュと伏せ字だけを保存し、期限は 7 日後にする", async () => {
    const workspaceId = await createWorkspace(["user_me"]);

    const res = await invite("user_me", workspaceId, { email: " Taro@Example.com " });

    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; emailMasked: string; expiresAt: string };
    expect(body).toEqual({
      id: expect.any(String),
      emailMasked: "ta***@example.com",
      expiresAt: expect.any(String),
    });
    expect(new Date(body.expiresAt).getTime() - Date.now()).toBeGreaterThan(7 * DAY - 60_000);
    expect(new Date(body.expiresAt).getTime() - Date.now()).toBeLessThanOrEqual(7 * DAY);
    const rows = await db.select().from(workspaceInvitations);
    expect(rows).toEqual([
      {
        id: body.id,
        workspaceId,
        emailHmac: hashEmail(TEST_INVITATION_EMAIL_KEY, "taro@example.com"),
        emailMasked: "ta***@example.com",
        invitedBy: "user_me",
        expiresAt: new Date(body.expiresAt),
        createdAt: expect.any(Date),
      },
    ]);
    expect(JSON.stringify(rows).toLowerCase()).not.toContain("taro@");
  });

  it("Clerk に登録している人と、していない人で、同じ応答を返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);

    const registered = await invite("user_me", workspaceId, { email: "outside@example.com" });
    const unregistered = await invite("user_me", workspaceId, { email: "nobody@example.com" });

    expect(registered.status).toBe(unregistered.status);
    expect(Object.keys((await registered.json()) as object)).toEqual(
      Object.keys((await unregistered.json()) as object),
    );
  });

  it.each([
    ["形式が違う", { email: "taro" }],
    ["空", { email: " " }],
    ["255 文字ある", { email: `${"a".repeat(243)}@example.com` }],
    ["指定がない", {}],
  ])("メールアドレスが %s なら、入力を返さずに 400 を返す", async (_, body) => {
    const workspaceId = await createWorkspace(["user_me"]);

    const res = await invite("user_me", workspaceId, body);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Bad Request" });
    expect(await db.select().from(workspaceInvitations)).toEqual([]);
  });

  it("メンバーの確認済みメールアドレスなら、大文字小文字が違っても 409 を返す", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);

    const res = await invite("user_me", workspaceId, { email: "other@example.com" });

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "ALREADY_MEMBER" });
    expect(await db.select().from(workspaceInvitations)).toEqual([]);
  });

  it("期限内の招待があるアドレスなら、409 を返す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    await insertInvitation(workspaceId, "taro@example.com", new Date(Date.now() + DAY));

    const res = await invite("user_me", workspaceId, { email: "Taro@example.com" });

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "ALREADY_INVITED" });
  });

  it("期限切れの招待があるアドレスなら、古い招待を消して作り直す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const expired = await insertInvitation(
      workspaceId,
      "taro@example.com",
      new Date(Date.now() - 1),
    );

    const res = await invite("user_me", workspaceId, { email: "taro@example.com" });

    expect(res.status).toBe(201);
    const rows = await db.select().from(workspaceInvitations);
    expect(rows).toHaveLength(1);
    expect(rows[0].id).not.toBe(expired.id);
  });

  it("メンバーと期限内の招待で 10 人に達していたら、409 を返す", async () => {
    const workspaceId = await createWorkspace(
      Array.from({ length: 9 }, (_, i) => (i === 0 ? "user_me" : `user_${i}`)),
    );
    await insertInvitation(workspaceId, "first@example.com", new Date(Date.now() + DAY));

    const res = await invite("user_me", workspaceId, { email: "second@example.com" });

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "SEATS_FULL" });
  });

  it("期限切れの招待は、枠に数えない", async () => {
    const workspaceId = await createWorkspace(
      Array.from({ length: 9 }, (_, i) => (i === 0 ? "user_me" : `user_${i}`)),
    );
    await insertInvitation(workspaceId, "first@example.com", new Date(Date.now() - 1));

    const res = await invite("user_me", workspaceId, { email: "second@example.com" });

    expect(res.status).toBe(201);
  });

  it("残り 2 枠に 3 人を同時に招待しても、10 人を超えない", async () => {
    const workspaceId = await createWorkspace(
      Array.from({ length: 8 }, (_, i) => (i === 0 ? "user_me" : `user_${i}`)),
    );

    const results = await runWithWritesBlocked(db, workspaceInvitations, 3, () =>
      Promise.all(
        ["a@example.com", "b@example.com", "c@example.com"].map((email) =>
          invite("user_me", workspaceId, { email }),
        ),
      ),
    );

    expect(results.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([201, 201, 409]);
    expect(await db.select().from(workspaceInvitations)).toHaveLength(2);
  });

  it("Clerk の応答を待つ間に除名されたら、404 を返して招待を作らない", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const removedWhileWaiting = createTestApp(db, {
      users: {
        getProfiles: async () => new Map(),
        getVerifiedEmails: async () => {
          await db.delete(workspaceMembers).where(eq(workspaceMembers.userId, "user_me"));
          return [];
        },
        getIdsByVerifiedEmail: async () => [],
      },
    });

    const res = await requestAs(
      removedWhileWaiting,
      "user_me",
      `/workspaces/${workspaceId}/invitations`,
      {
        method: "POST",
        body: { email: "taro@example.com" },
      },
    );

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
    expect(await db.select().from(workspaceInvitations)).toEqual([]);
  });

  it("所属していないチームなら、404 を返す", async () => {
    const workspaceId = await createWorkspace(["user_other"]);

    const res = await invite("user_me", workspaceId, { email: "taro@example.com" });

    expect(res.status).toBe(404);
    expect(await db.select().from(workspaceInvitations)).toEqual([]);
  });
});

describe("DELETE /api/workspaces/:workspaceId/invitations/:invitationId", () => {
  const revoke = (workspaceId: string, invitationId: string) =>
    requestAs(app, "user_me", `/workspaces/${workspaceId}/invitations/${invitationId}`, {
      method: "DELETE",
    });

  it("招待を取り消す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const invitation = await insertInvitation(
      workspaceId,
      "taro@example.com",
      new Date(Date.now() + DAY),
    );

    const res = await revoke(workspaceId, invitation.id);

    expect(res.status).toBe(204);
    expect(await db.select().from(workspaceInvitations)).toEqual([]);
  });

  it("別のチームの招待は、404 を返して消さない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const otherWorkspaceId = await createWorkspace(["user_other"]);
    const invitation = await insertInvitation(
      otherWorkspaceId,
      "taro@example.com",
      new Date(Date.now() + DAY),
    );

    const res = await revoke(workspaceId, invitation.id);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
    expect(await db.select().from(workspaceInvitations)).toHaveLength(1);
  });

  it.each([
    ["存在しない", "0190a6b2-7c3d-7e4f-8a5b-6c7d8e9f0a1b"],
    ["UUID でない", "not-a-uuid"],
  ])("招待 ID が %s なら、404 を返す", async (_, invitationId) => {
    const workspaceId = await createWorkspace(["user_me"]);

    expect((await revoke(workspaceId, invitationId)).status).toBe(404);
  });
});

describe("deleteExpiredInvitations", () => {
  it("期限切れの招待だけを消す", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const valid = await insertInvitation(
      workspaceId,
      "valid@example.com",
      new Date(Date.now() + DAY),
    );
    await insertInvitation(workspaceId, "expired@example.com", new Date(Date.now() - 1));

    await deleteExpiredInvitations(db);

    expect((await db.select().from(workspaceInvitations)).map(({ id }) => id)).toEqual([valid.id]);
  });
});

describe("POST /api/workspaces/:workspaceId/invitations の回数制限", () => {
  const limitedApp = () =>
    createTestApp(db, {
      users: createFakeUserDirectory({
        user_me: { name: "わたし", imageUrl: null, verifiedEmails: ["me@example.com"] },
        user_other: { name: "ほか", imageUrl: null, verifiedEmails: ["other@example.com"] },
      }),
      rateLimiters: {
        workspaceCreation: { attempt: () => true },
        invitation: createRateLimiter(RATE_LIMITS.invitation),
      },
    });

  const inviteWith = (
    target: ReturnType<typeof createTestApp>,
    workspaceId: string,
    email: string,
  ) =>
    requestAs(target, "user_me", `/workspaces/${workspaceId}/invitations`, {
      method: "POST",
      body: { email },
    });

  it("メンバーのアドレスで断られた回も数え、21 回目は 429 を返す", async () => {
    const target = limitedApp();
    const workspaceId = await createWorkspace(["user_me", "user_other"]);

    for (let i = 0; i < 20; i++) {
      expect((await inviteWith(target, workspaceId, "other@example.com")).status).toBe(409);
    }
    const res = await inviteWith(target, workspaceId, "other@example.com");

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "Too Many Requests" });
  });

  it("チームを変えても、同じ人なら合わせて数える", async () => {
    const target = limitedApp();
    const first = await createWorkspace(["user_me"]);
    const second = await createWorkspace(["user_me"]);

    for (let i = 0; i < 20; i++) {
      await inviteWith(target, first, `user${i}@example.com`);
    }

    expect((await inviteWith(target, second, "new@example.com")).status).toBe(429);
    expect(
      await db
        .select()
        .from(workspaceInvitations)
        .where(eq(workspaceInvitations.workspaceId, second)),
    ).toEqual([]);
  });

  it("形式が違う入力は数えない", async () => {
    const target = limitedApp();
    const workspaceId = await createWorkspace(["user_me"]);

    for (let i = 0; i < 20; i++) {
      expect((await inviteWith(target, workspaceId, "invalid")).status).toBe(400);
    }

    expect((await inviteWith(target, workspaceId, "taro@example.com")).status).toBe(201);
  });
});

describe("変更の通知", () => {
  it("招待の作成をメンバーと招待された本人に、取り消しをメンバーだけに知らせる", async () => {
    const workspaceId = await createWorkspace(["user_me", "user_other"]);
    const received = recordMessages(hub, ["user_me", "user_other", "user_outside"]);
    const changed = { type: "changed", workspaceId, target: "members" };
    const invited = { type: "changed", workspaceId, target: "invitations" };

    const res = await invite("user_me", workspaceId, { email: "Outside@example.com" });
    const { id } = (await res.json()) as { id: string };
    expect(received).toEqual({
      user_me: [changed],
      user_other: [changed],
      user_outside: [invited],
    });
    await requestAs(app, "user_other", `/workspaces/${workspaceId}/invitations/${id}`, {
      method: "DELETE",
    });

    expect(received).toEqual({
      user_me: [changed, changed],
      user_other: [changed, changed],
      user_outside: [invited],
    });
  });

  it("招待された人を調べられなくても、招待は作る", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const workspaceId = await createWorkspace(["user_me"]);
    const unavailable = createTestApp(db, {
      users: {
        ...createFakeUserDirectory(),
        getIdsByVerifiedEmail: async () => {
          throw new Error("Clerk");
        },
      },
    });

    const res = await requestAs(unavailable, "user_me", `/workspaces/${workspaceId}/invitations`, {
      method: "POST",
      body: { email: "outside@example.com" },
    });

    expect(res.status).toBe(201);
    expect(await db.select().from(workspaceInvitations)).toHaveLength(1);
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });

  it("断った招待では知らせない", async () => {
    const workspaceId = await createWorkspace(["user_me"]);
    const invitation = { email: "outside@example.com" };
    await invite("user_me", workspaceId, invitation);
    const received = recordMessages(hub, ["user_me", "user_outside"]);

    expect((await invite("user_me", workspaceId, invitation)).status).toBe(409);

    expect(received).toEqual({ user_me: [], user_outside: [] });
  });
});
