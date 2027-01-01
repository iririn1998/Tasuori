import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  workspaceInvitationDismissals,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from "../db/schema.ts";
import { createHub } from "../realtime/hub.ts";
import { createTestApp, requestAs, TEST_INVITATION_EMAIL_KEY } from "../testing/app.ts";
import { runWithWritesBlocked } from "../testing/concurrency.ts";
import { useTestDatabase } from "../testing/database.ts";
import { recordMessages } from "../testing/realtime.ts";
import { createFakeUserDirectory } from "../testing/users.ts";
import { hashEmail } from "./email.ts";

const db = useTestDatabase();
const hub = createHub();
const app = createTestApp(db, {
  hub,
  users: createFakeUserDirectory({
    user_me: {
      name: "わたし",
      imageUrl: null,
      verifiedEmails: ["me@example.com", "Me.Sub@Example.com"],
    },
    user_owner: {
      name: "オーナー",
      imageUrl: "https://img.example.com/owner",
      verifiedEmails: ["owner@example.com"],
    },
    user_no_email: { name: "メールなし", imageUrl: null, verifiedEmails: [] },
  }),
});

const DAY = 24 * 60 * 60 * 1000;

const createWorkspace = async (name: string, memberIds: string[]) => {
  const [workspace] = await db.insert(workspaces).values({ name, idPrefix: "TSK" }).returning();
  if (memberIds.length > 0) {
    await db
      .insert(workspaceMembers)
      .values(memberIds.map((userId) => ({ workspaceId: workspace.id, userId })));
  }
  return workspace;
};

const insertInvitation = async (
  workspaceId: string,
  email: string,
  {
    expiresAt = new Date(Date.now() + 7 * DAY),
    createdAt = new Date(),
    invitedBy = "user_owner",
  } = {},
) => {
  const [invitation] = await db
    .insert(workspaceInvitations)
    .values({
      workspaceId,
      emailHmac: hashEmail(TEST_INVITATION_EMAIL_KEY, email),
      emailMasked: "me***@example.com",
      invitedBy,
      expiresAt,
      createdAt,
    })
    .returning();
  return invitation;
};

type InvitationList = { invitations: { id: string; dismissed: boolean }[] };

const listInvitations = async (userId = "user_me") =>
  (await (await requestAs(app, userId, "/invitations")).json()) as InvitationList;

const accept = (invitationId: string, userId = "user_me") =>
  requestAs(app, userId, `/invitations/${invitationId}/accept`, { method: "POST" });

const setDismissal = (method: "PUT" | "DELETE", invitationId: string, userId = "user_me") =>
  requestAs(app, userId, `/invitations/${invitationId}/dismissal`, { method });

const memberIdsOf = async (workspaceId: string) =>
  (
    await db
      .select({ userId: workspaceMembers.userId })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspaceId))
  )
    .map(({ userId }) => userId)
    .toSorted();

const invitationIds = async () =>
  (await db.select({ id: workspaceInvitations.id }).from(workspaceInvitations)).map(({ id }) => id);

describe("GET /api/invitations", () => {
  it("自分の確認済みアドレス宛てで期限内の招待を、届いた順に返す", async () => {
    const design = await createWorkspace("デザイン", ["user_owner"]);
    const dev = await createWorkspace("開発", ["user_owner"]);
    const expiresAt = new Date(Date.now() + 3 * DAY);
    const later = await insertInvitation(design.id, "me.sub@example.com", {
      createdAt: new Date("2026-12-02T00:00:00Z"),
      expiresAt,
    });
    const earlier = await insertInvitation(dev.id, "me@example.com", {
      createdAt: new Date("2026-12-01T00:00:00Z"),
      expiresAt,
      invitedBy: "user_deleted",
    });

    const res = await requestAs(app, "user_me", "/invitations");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      invitations: [
        {
          id: earlier.id,
          workspace: { id: dev.id, name: "開発" },
          invitedBy: { userId: "user_deleted", name: null, imageUrl: null },
          expiresAt: expiresAt.toISOString(),
          dismissed: false,
        },
        {
          id: later.id,
          workspace: { id: design.id, name: "デザイン" },
          invitedBy: {
            userId: "user_owner",
            name: "オーナー",
            imageUrl: "https://img.example.com/owner",
          },
          expiresAt: expiresAt.toISOString(),
          dismissed: false,
        },
      ],
    });
  });

  it("他の人宛て、期限切れ、すでに所属しているチームからの招待は返さない", async () => {
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const joined = await createWorkspace("所属済み", ["user_owner", "user_me"]);
    await insertInvitation(workspace.id, "someone@example.com");
    await insertInvitation(workspace.id, "me@example.com", { expiresAt: new Date(Date.now() - 1) });
    await insertInvitation(joined.id, "me@example.com");

    expect(await listInvitations()).toEqual({ invitations: [] });
  });

  it("同じチームから別々のアドレス宛てに届いていたら、最初に届いた 1 件にまとめる", async () => {
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const first = await insertInvitation(workspace.id, "me.sub@example.com", {
      createdAt: new Date("2026-12-01T00:00:00Z"),
    });
    await insertInvitation(workspace.id, "me@example.com", {
      createdAt: new Date("2026-12-02T00:00:00Z"),
    });

    const { invitations } = await listInvitations();

    expect(invitations.map(({ id }) => id)).toEqual([first.id]);
  });

  it("確認済みのアドレスがなければ、空の一覧を返す", async () => {
    expect(await listInvitations("user_no_email")).toEqual({ invitations: [] });
  });

  it("ログインしていなければ、401 を返す", async () => {
    expect((await requestAs(app, undefined, "/invitations")).status).toBe(401);
  });
});

describe("POST /api/invitations/:invitationId/accept", () => {
  it("チームに参加し、同じチームからの自分宛ての招待をまとめて消す", async () => {
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const other = await createWorkspace("デザイン", ["user_owner"]);
    const invitation = await insertInvitation(workspace.id, "me@example.com");
    await insertInvitation(workspace.id, "me.sub@example.com");
    const otherTeamInvitation = await insertInvitation(other.id, "me@example.com");
    const someoneElse = await insertInvitation(workspace.id, "someone@example.com");

    const res = await accept(invitation.id);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: workspace.id, name: "開発", idPrefix: "TSK" });
    expect(await memberIdsOf(workspace.id)).toEqual(["user_me", "user_owner"]);
    expect((await invitationIds()).toSorted()).toEqual(
      [otherTeamInvitation.id, someoneElse.id].toSorted(),
    );
  });

  it("残り 1 枠を予約している招待なら、定員いっぱいでも参加できる", async () => {
    const workspace = await createWorkspace(
      "開発",
      Array.from({ length: 9 }, (_, i) => `user_${i}`),
    );
    const invitation = await insertInvitation(workspace.id, "me@example.com");

    expect((await accept(invitation.id)).status).toBe(200);
    expect(await memberIdsOf(workspace.id)).toHaveLength(10);
  });

  it("すでに所属していれば、自分宛ての招待を消して成功として返す", async () => {
    const workspace = await createWorkspace("開発", ["user_owner", "user_me"]);
    const invitation = await insertInvitation(workspace.id, "me@example.com");

    const res = await accept(invitation.id);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: workspace.id, name: "開発", idPrefix: "TSK" });
    expect(await memberIdsOf(workspace.id)).toEqual(["user_me", "user_owner"]);
    expect(await invitationIds()).toEqual([]);
  });

  it("所属が 20 チームに達していたら、招待を残したまま 409 を返す", async () => {
    for (let i = 0; i < 20; i++) {
      await createWorkspace(`チーム${i}`, ["user_me"]);
    }
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const invitation = await insertInvitation(workspace.id, "me@example.com");

    const res = await accept(invitation.id);

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "WORKSPACE_LIMIT_REACHED" });
    expect(await memberIdsOf(workspace.id)).toEqual(["user_owner"]);
    expect(await invitationIds()).toEqual([invitation.id]);
  });

  it("所属が 19 チームのときに 2 つの招待で同時に参加しても、20 チームを超えない", async () => {
    for (let i = 0; i < 19; i++) {
      await createWorkspace(`チーム${i}`, ["user_me"]);
    }
    const first = await createWorkspace("開発", ["user_owner"]);
    const second = await createWorkspace("デザイン", ["user_owner"]);
    const invitations = [
      await insertInvitation(first.id, "me@example.com"),
      await insertInvitation(second.id, "me@example.com"),
    ];

    const results = await runWithWritesBlocked(db, workspaceMembers, 2, () =>
      Promise.all(invitations.map(({ id }) => accept(id))),
    );

    expect(results.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([200, 409]);
    expect(
      await db.select().from(workspaceMembers).where(eq(workspaceMembers.userId, "user_me")),
    ).toHaveLength(20);
  });

  it.each([
    ["他の人宛て", "someone@example.com", new Date(Date.now() + DAY)],
    ["期限切れ", "me@example.com", new Date(Date.now() - 1)],
  ])(
    "%s の招待なら、存在しないときと同じ 404 を返して参加させない",
    async (_, email, expiresAt) => {
      const workspace = await createWorkspace("開発", ["user_owner"]);
      const invitation = await insertInvitation(workspace.id, email, { expiresAt });

      const res = await accept(invitation.id);

      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Not Found" });
      expect(await memberIdsOf(workspace.id)).toEqual(["user_owner"]);
    },
  );

  it.each([
    ["存在しない", "0190a6b2-7c3d-7e4f-8a5b-6c7d8e9f0a1b"],
    ["UUID でない", "not-a-uuid"],
  ])("招待 ID が %s なら、404 を返す", async (_, invitationId) => {
    const res = await accept(invitationId);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
  });

  it("確認済みのアドレスがなければ、404 を返す", async () => {
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const invitation = await insertInvitation(workspace.id, "me@example.com");

    expect((await accept(invitation.id, "user_no_email")).status).toBe(404);
  });
});

describe("PUT・DELETE /api/invitations/:invitationId/dismissal", () => {
  it("非表示にすると、一覧で dismissed になり、再表示すると戻る", async () => {
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const invitation = await insertInvitation(workspace.id, "me@example.com");

    expect((await setDismissal("PUT", invitation.id)).status).toBe(204);
    expect((await listInvitations()).invitations).toEqual([
      expect.objectContaining({ id: invitation.id, dismissed: true }),
    ]);

    expect((await setDismissal("DELETE", invitation.id)).status).toBe(204);
    expect((await listInvitations()).invitations).toEqual([
      expect.objectContaining({ id: invitation.id, dismissed: false }),
    ]);
  });

  it("何度非表示にしても、同じ結果になる", async () => {
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const invitation = await insertInvitation(workspace.id, "me@example.com");

    expect((await setDismissal("PUT", invitation.id)).status).toBe(204);
    expect((await setDismissal("PUT", invitation.id)).status).toBe(204);
    expect(await db.select().from(workspaceInvitationDismissals)).toHaveLength(1);
  });

  it("非表示にしても、招待した側には有効なまま見え、参加もできる", async () => {
    const workspace = await createWorkspace("開発", ["user_owner"]);
    const invitation = await insertInvitation(workspace.id, "me@example.com");
    await setDismissal("PUT", invitation.id);

    const members = await requestAs(app, "user_owner", `/workspaces/${workspace.id}/members`);

    expect(await members.json()).toMatchObject({ invitations: [{ id: invitation.id }] });
    expect((await accept(invitation.id)).status).toBe(200);
  });

  it.each(["PUT", "DELETE"] as const)(
    "他の人宛ての招待なら、%s でも 404 を返す",
    async (method) => {
      const workspace = await createWorkspace("開発", ["user_owner"]);
      const invitation = await insertInvitation(workspace.id, "someone@example.com");

      const res = await setDismissal(method, invitation.id);

      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Not Found" });
      expect(await db.select().from(workspaceInvitationDismissals)).toEqual([]);
    },
  );
});

describe("変更の通知", () => {
  it.each([
    ["新しく参加した", ["user_owner"]],
    ["すでに所属している", ["user_owner", "user_me"]],
  ])("%sとき、メンバーには一覧の変更を、本人にはチームの変更も知らせる", async (_, memberIds) => {
    const workspace = await createWorkspace("開発チーム", memberIds);
    const invitation = await insertInvitation(workspace.id, "me@example.com");
    const received = recordMessages(hub, ["user_me", "user_owner", "user_outside"]);

    expect((await accept(invitation.id)).status).toBe(200);

    const members = { type: "changed", workspaceId: workspace.id, target: "members" };
    expect(received).toEqual({
      user_me: [members, { type: "changed", workspaceId: workspace.id, target: "workspaces" }],
      user_owner: [members],
      user_outside: [],
    });
  });

  it("参加を断ったときは知らせない", async () => {
    const workspace = await createWorkspace("開発チーム", ["user_owner"]);
    const invitation = await insertInvitation(workspace.id, "someone@example.com");
    const received = recordMessages(hub, ["user_me", "user_owner"]);

    expect((await accept(invitation.id)).status).toBe(404);

    expect(received).toEqual({ user_me: [], user_owner: [] });
  });
});
