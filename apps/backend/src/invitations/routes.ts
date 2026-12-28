import { and, asc, eq, inArray, notExists } from "drizzle-orm";
import { Hono } from "hono";
import * as v from "valibot";
import type { UserEnv } from "../auth/requireUser.ts";
import type { Database, Transaction } from "../db/client.ts";
import { lockUser, lockWorkspace } from "../db/locks.ts";
import {
  workspaceInvitationDismissals,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from "../db/schema.ts";
import type { Notifier } from "../realtime/notifier.ts";
import { missingProfile, type UserDirectory } from "../users/directory.ts";
import { uuidSchema } from "../validation.ts";
import { MAX_WORKSPACES_PER_USER } from "../workspaces/limits.ts";
import { isUnexpired } from "./conditions.ts";
import { hashEmail } from "./email.ts";

type Dependencies = {
  db: Database;
  users: UserDirectory;
  notifier: Notifier;
  invitationEmailKey: Buffer;
};

// 本人宛てで期限内の招待を探す。一致しない・期限切れ・存在しないは、区別せずに undefined を返す
const findOwnInvitation = async (
  executor: Database | Transaction,
  invitationId: string,
  emailHmacs: string[],
  lock?: "update" | "share",
) => {
  if (!v.is(uuidSchema, invitationId)) {
    return undefined;
  }
  const query = executor
    .select({ id: workspaceInvitations.id, workspaceId: workspaceInvitations.workspaceId })
    .from(workspaceInvitations)
    .where(
      and(
        eq(workspaceInvitations.id, invitationId),
        inArray(workspaceInvitations.emailHmac, emailHmacs),
        isUnexpired(),
      ),
    );
  const [invitation] = await (lock ? query.for(lock) : query);
  return invitation;
};

// 招待された人の側から、自分宛ての招待を見る・非表示にする・参加する
export const invitationRoutes = ({ db, users, notifier, invitationEmailKey }: Dependencies) => {
  // 本人の確認済みメールアドレスのハッシュ。Clerk への問い合わせは、ロックを取る前に済ませる
  const ownEmailHmacs = async (userId: string) =>
    (await users.getVerifiedEmails([userId])).map((email) => hashEmail(invitationEmailKey, email));

  return new Hono<UserEnv>()
    .get("/", async (c) => {
      const { userId } = c.var;
      const emailHmacs = await ownEmailHmacs(userId);
      // 同じチームから別々のアドレス宛てに届いていても、チームごとに 1 件（最初に届いたもの）にまとめる
      const rows = await db
        .selectDistinctOn([workspaceInvitations.workspaceId], {
          id: workspaceInvitations.id,
          workspaceId: workspaces.id,
          workspaceName: workspaces.name,
          invitedBy: workspaceInvitations.invitedBy,
          expiresAt: workspaceInvitations.expiresAt,
          createdAt: workspaceInvitations.createdAt,
          dismissedAt: workspaceInvitationDismissals.createdAt,
        })
        .from(workspaceInvitations)
        .innerJoin(workspaces, eq(workspaces.id, workspaceInvitations.workspaceId))
        .leftJoin(
          workspaceInvitationDismissals,
          and(
            eq(workspaceInvitationDismissals.invitationId, workspaceInvitations.id),
            eq(workspaceInvitationDismissals.userId, userId),
          ),
        )
        .where(
          and(
            inArray(workspaceInvitations.emailHmac, emailHmacs),
            isUnexpired(),
            notExists(
              db
                .select()
                .from(workspaceMembers)
                .where(
                  and(
                    eq(workspaceMembers.workspaceId, workspaceInvitations.workspaceId),
                    eq(workspaceMembers.userId, userId),
                  ),
                ),
            ),
          ),
        )
        .orderBy(
          workspaceInvitations.workspaceId,
          asc(workspaceInvitations.createdAt),
          asc(workspaceInvitations.id),
        );
      const invitations = rows.toSorted(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
      );
      const profiles = await users.getProfiles(invitations.map(({ invitedBy }) => invitedBy));
      return c.json({
        invitations: invitations.map((invitation) => ({
          id: invitation.id,
          workspace: { id: invitation.workspaceId, name: invitation.workspaceName },
          invitedBy: {
            userId: invitation.invitedBy,
            ...(profiles.get(invitation.invitedBy) ?? missingProfile),
          },
          expiresAt: invitation.expiresAt,
          dismissed: invitation.dismissedAt !== null,
        })),
      });
    })
    .post("/:invitationId/accept", async (c) => {
      const { userId } = c.var;
      const invitationId = c.req.param("invitationId");
      const emailHmacs = await ownEmailHmacs(userId);
      const result = await db.transaction(async (tx) => {
        await lockUser(tx, userId);
        const found = await findOwnInvitation(tx, invitationId, emailHmacs);
        if (!found) {
          return "NOT_FOUND";
        }
        await lockWorkspace(tx, found.workspaceId);
        // チームの行をロックしたあとで、取り消されていないかを確かめ直す
        const invitation = await findOwnInvitation(tx, invitationId, emailHmacs, "update");
        if (!invitation) {
          return "NOT_FOUND";
        }
        const memberships = await tx
          .select({ workspaceId: workspaceMembers.workspaceId })
          .from(workspaceMembers)
          .where(eq(workspaceMembers.userId, userId));
        const alreadyMember = memberships.some(
          ({ workspaceId }) => workspaceId === invitation.workspaceId,
        );
        if (!alreadyMember && memberships.length >= MAX_WORKSPACES_PER_USER) {
          return "WORKSPACE_LIMIT_REACHED";
        }
        if (!alreadyMember) {
          await tx.insert(workspaceMembers).values({ workspaceId: invitation.workspaceId, userId });
        }
        // 別のアドレス宛てに同じチームから届いていた招待も、まとめて消して枠を空ける
        await tx
          .delete(workspaceInvitations)
          .where(
            and(
              eq(workspaceInvitations.workspaceId, invitation.workspaceId),
              inArray(workspaceInvitations.emailHmac, emailHmacs),
            ),
          );
        const [workspace] = await tx
          .select({ id: workspaces.id, name: workspaces.name, idPrefix: workspaces.idPrefix })
          .from(workspaces)
          .where(eq(workspaces.id, invitation.workspaceId));
        return workspace;
      });
      if (result === "NOT_FOUND") {
        return c.json({ error: "Not Found" }, 404);
      }
      if (result === "WORKSPACE_LIMIT_REACHED") {
        return c.json({ error: "Conflict", code: result }, 409);
      }
      // すでに所属していても、招待が消えてメンバーの一覧が変わるので知らせる
      await notifier.notifyMembers(result.id, "members");
      await notifier.notifyUsers([userId], result.id, "workspaces");
      return c.json(result);
    })
    .put("/:invitationId/dismissal", async (c) => {
      const { userId } = c.var;
      const emailHmacs = await ownEmailHmacs(userId);
      const dismissed = await db.transaction(async (tx) => {
        const invitation = await findOwnInvitation(
          tx,
          c.req.param("invitationId"),
          emailHmacs,
          "share",
        );
        if (!invitation) {
          return false;
        }
        await tx
          .insert(workspaceInvitationDismissals)
          .values({ invitationId: invitation.id, userId })
          .onConflictDoNothing();
        return true;
      });
      if (!dismissed) {
        return c.json({ error: "Not Found" }, 404);
      }
      return c.body(null, 204);
    })
    .delete("/:invitationId/dismissal", async (c) => {
      const { userId } = c.var;
      const emailHmacs = await ownEmailHmacs(userId);
      const invitation = await findOwnInvitation(db, c.req.param("invitationId"), emailHmacs);
      if (!invitation) {
        return c.json({ error: "Not Found" }, 404);
      }
      await db
        .delete(workspaceInvitationDismissals)
        .where(
          and(
            eq(workspaceInvitationDismissals.invitationId, invitation.id),
            eq(workspaceInvitationDismissals.userId, userId),
          ),
        );
      return c.body(null, 204);
    });
};
