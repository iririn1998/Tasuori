import { sValidator } from "@hono/standard-validator";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import * as v from "valibot";
import type { Database } from "../db/client.ts";
import { lockWorkspace } from "../db/locks.ts";
import { workspaceInvitations, workspaceMembers } from "../db/schema.ts";
import { rateLimit, type RateLimiter } from "../rateLimit.ts";
import type { Notifier } from "../realtime/notifier.ts";
import type { UserDirectory } from "../users/directory.ts";
import { rejectInvalidInput, uuidSchema } from "../validation.ts";
import { MAX_SEATS_PER_WORKSPACE } from "../workspaces/limits.ts";
import type { MemberEnv } from "../workspaces/requireMembership.ts";
import { isExpired } from "./conditions.ts";
import { hashEmail, maskEmail, normalizeEmail } from "./email.ts";
import { INVITATION_TTL_DAYS, invitationInputSchema } from "./schema.ts";

type Dependencies = {
  db: Database;
  users: UserDirectory;
  notifier: Notifier;
  invitationEmailKey: Buffer;
  rateLimiter: RateLimiter;
};

// チームの側から招待を作る・取り消す。応答は、宛先が登録しているかどうかで変えない
export const workspaceInvitationRoutes = ({
  db,
  users,
  notifier,
  invitationEmailKey,
  rateLimiter,
}: Dependencies) =>
  new Hono<MemberEnv>()
    // 既存メンバーのアドレスで断られた回も数え、メンバーのアドレスを何度も試せないようにする
    .post(
      "/",
      sValidator("json", invitationInputSchema, rejectInvalidInput),
      rateLimit(rateLimiter),
      async (c) => {
        const { workspaceId, userId } = c.var;
        const { email } = c.req.valid("json");

        // Clerk への問い合わせは、ロックを取る前に済ませる
        const memberIds = (
          await db
            .select({ userId: workspaceMembers.userId })
            .from(workspaceMembers)
            .where(eq(workspaceMembers.workspaceId, workspaceId))
        ).map((member) => member.userId);
        const memberEmails = await users.getVerifiedEmails(memberIds);
        if (memberEmails.some((memberEmail) => normalizeEmail(memberEmail) === email)) {
          return c.json({ error: "Conflict", code: "ALREADY_MEMBER" }, 409);
        }

        const emailHmac = hashEmail(invitationEmailKey, email);
        const result = await db.transaction(async (tx) => {
          await lockWorkspace(tx, workspaceId);
          // Clerk の応答を待つ間に除名された・チームが消された場合は、招待させない
          const currentMemberIds = (
            await tx
              .select({ userId: workspaceMembers.userId })
              .from(workspaceMembers)
              .where(eq(workspaceMembers.workspaceId, workspaceId))
          ).map((member) => member.userId);
          if (!currentMemberIds.includes(userId)) {
            return "NOT_FOUND";
          }
          await tx
            .delete(workspaceInvitations)
            .where(and(eq(workspaceInvitations.workspaceId, workspaceId), isExpired()));
          const invitations = await tx
            .select({ emailHmac: workspaceInvitations.emailHmac })
            .from(workspaceInvitations)
            .where(eq(workspaceInvitations.workspaceId, workspaceId));
          if (invitations.some((invitation) => invitation.emailHmac === emailHmac)) {
            return "ALREADY_INVITED";
          }
          if (currentMemberIds.length + invitations.length >= MAX_SEATS_PER_WORKSPACE) {
            return "SEATS_FULL";
          }
          const [invitation] = await tx
            .insert(workspaceInvitations)
            .values({
              workspaceId,
              emailHmac,
              emailMasked: maskEmail(email),
              invitedBy: userId,
              expiresAt: sql`now() + make_interval(days => ${INVITATION_TTL_DAYS})`,
            })
            .returning({
              id: workspaceInvitations.id,
              emailMasked: workspaceInvitations.emailMasked,
              expiresAt: workspaceInvitations.expiresAt,
            });
          return invitation;
        });

        if (result === "NOT_FOUND") {
          return c.json({ error: "Not Found" }, 404);
        }
        if (typeof result === "string") {
          return c.json({ error: "Conflict", code: result }, 409);
        }
        await notifier.notifyMembers(workspaceId, "members");
        return c.json(result, 201);
      },
    )
    .delete("/:invitationId", async (c) => {
      const invitationId = c.req.param("invitationId");
      if (!v.is(uuidSchema, invitationId)) {
        return c.json({ error: "Not Found" }, 404);
      }
      const deleted = await db
        .delete(workspaceInvitations)
        .where(
          and(
            eq(workspaceInvitations.id, invitationId),
            eq(workspaceInvitations.workspaceId, c.var.workspaceId),
          ),
        )
        .returning({ id: workspaceInvitations.id });
      if (deleted.length === 0) {
        return c.json({ error: "Not Found" }, 404);
      }
      await notifier.notifyMembers(c.var.workspaceId, "members");
      return c.body(null, 204);
    });
