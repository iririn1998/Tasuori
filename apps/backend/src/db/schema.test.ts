import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { useTestDatabase } from "../testing/database.ts";
import {
  tasks,
  workspaceInvitationDismissals,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from "./schema.ts";

const db = useTestDatabase();

const insertWorkspaceWithInvitation = async () => {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: "開発チーム", idPrefix: "TSK" })
    .returning();
  await db.insert(workspaceMembers).values({ workspaceId: workspace.id, userId: "user_owner" });
  const [invitation] = await db
    .insert(workspaceInvitations)
    .values({
      workspaceId: workspace.id,
      emailHmac: "hmac",
      emailMasked: "ta***@example.com",
      invitedBy: "user_owner",
      expiresAt: new Date(),
    })
    .returning();
  await db
    .insert(workspaceInvitationDismissals)
    .values({ invitationId: invitation.id, userId: "user_invitee" });
  return { workspace, invitation };
};

describe("workspaces", () => {
  it("ID は UUIDv7 で作られる", async () => {
    const { workspace, invitation } = await insertWorkspaceWithInvitation();

    expect(workspace.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab]/);
    expect(invitation.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab]/);
  });

  it("チームを消すと、所属・招待・非表示の記録も消える", async () => {
    const { workspace } = await insertWorkspaceWithInvitation();

    await db.delete(workspaces).where(eq(workspaces.id, workspace.id));

    expect(await db.select().from(workspaceMembers)).toEqual([]);
    expect(await db.select().from(workspaceInvitations)).toEqual([]);
    expect(await db.select().from(workspaceInvitationDismissals)).toEqual([]);
  });

  it("チームを消すと、親子になったタスクも消える", async () => {
    const { workspace } = await insertWorkspaceWithInvitation();
    const task = {
      workspaceId: workspace.id,
      numberPrefix: "TSK",
      title: "設計",
      status: "todo",
      priority: "none",
      sortKey: "a0",
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: "user_owner",
      updatedBy: "user_owner",
    } as const;
    const parentId = crypto.randomUUID();
    await db.insert(tasks).values({ ...task, id: parentId, number: 1 });
    await db
      .insert(tasks)
      .values({ ...task, id: crypto.randomUUID(), number: 2, parentTaskId: parentId });

    await db.delete(workspaces).where(eq(workspaces.id, workspace.id));

    expect(await db.select().from(tasks)).toEqual([]);
  });

  it("招待を消すと、非表示の記録も消える", async () => {
    const { invitation } = await insertWorkspaceWithInvitation();

    await db.delete(workspaceInvitations).where(eq(workspaceInvitations.id, invitation.id));

    expect(await db.select().from(workspaceInvitationDismissals)).toEqual([]);
    expect(await db.select().from(workspaceMembers)).toHaveLength(1);
  });

  it("同じチームに同じメールアドレスの招待は 2 つ作れない", async () => {
    const { invitation } = await insertWorkspaceWithInvitation();

    await expect(
      db.insert(workspaceInvitations).values({ ...invitation, id: undefined }),
    ).rejects.toThrow();
  });
});
