import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Database } from "../db/client.ts";
import { lockWorkspace } from "../db/locks.ts";
import { tasks, workspaceInvitations, workspaceMembers } from "../db/schema.ts";
import { isUnexpired } from "../invitations/conditions.ts";
import type { Notifier } from "../realtime/notifier.ts";
import { missingProfile, type UserDirectory } from "../users/directory.ts";
import { MAX_SEATS_PER_WORKSPACE } from "../workspaces/limits.ts";
import type { MemberEnv } from "../workspaces/requireMembership.ts";

type Dependencies = { db: Database; users: UserDirectory; notifier: Notifier };

export const memberRoutes = ({ db, users, notifier }: Dependencies) =>
  new Hono<MemberEnv>()
    .get("/", async (c) => {
      const { workspaceId } = c.var;
      const [members, invitations] = await Promise.all([
        db
          .select({ userId: workspaceMembers.userId, joinedAt: workspaceMembers.joinedAt })
          .from(workspaceMembers)
          .where(eq(workspaceMembers.workspaceId, workspaceId))
          .orderBy(asc(workspaceMembers.joinedAt), asc(workspaceMembers.userId)),
        db
          .select({
            id: workspaceInvitations.id,
            emailMasked: workspaceInvitations.emailMasked,
            expiresAt: workspaceInvitations.expiresAt,
            invitedBy: workspaceInvitations.invitedBy,
          })
          .from(workspaceInvitations)
          .where(and(eq(workspaceInvitations.workspaceId, workspaceId), isUnexpired()))
          .orderBy(asc(workspaceInvitations.createdAt), asc(workspaceInvitations.id)),
      ]);
      const profiles = await users.getProfiles([
        ...members.map(({ userId }) => userId),
        ...invitations.map(({ invitedBy }) => invitedBy),
      ]);
      const userOf = (userId: string) => ({ userId, ...(profiles.get(userId) ?? missingProfile) });
      return c.json({
        members: members.map(({ userId, joinedAt }) => ({ ...userOf(userId), joinedAt })),
        invitations: invitations.map(({ invitedBy, ...invitation }) => ({
          ...invitation,
          invitedBy: userOf(invitedBy),
        })),
        seats: { used: members.length + invitations.length, limit: MAX_SEATS_PER_WORKSPACE },
      });
    })
    // 自分なら脱退、他の人なら除名。最後の 1 人は抜けられない（チームの削除へ案内する）。
    // 抜けた人の担当は未割当に戻す。編集ではないので、更新日時と更新者は変えない
    .delete("/:userId", async (c) => {
      const { workspaceId, userId } = c.var;
      const targetId = c.req.param("userId");
      const result = await db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId);
        const memberIds = (
          await tx
            .select({ userId: workspaceMembers.userId })
            .from(workspaceMembers)
            .where(eq(workspaceMembers.workspaceId, workspaceId))
        ).map((member) => member.userId);
        if (!memberIds.includes(userId) || !memberIds.includes(targetId)) {
          return "not_found";
        }
        if (memberIds.length === 1) {
          return "last_member";
        }
        await tx
          .delete(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, targetId),
            ),
          );
        await tx
          .update(tasks)
          .set({ assigneeId: null })
          .where(and(eq(tasks.workspaceId, workspaceId), eq(tasks.assigneeId, targetId)));
        return "removed";
      });
      if (result === "not_found") {
        return c.json({ error: "Not Found" }, 404);
      }
      if (result === "last_member") {
        return c.json({ error: "Conflict", code: "LAST_MEMBER" }, 409);
      }
      await notifier.notifyMembers(workspaceId, "tasks", "members");
      await notifier.notifyUsers([targetId], workspaceId, "workspaces");
      return c.body(null, 204);
    });
