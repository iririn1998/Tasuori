import {
  type AcceptInvitationResponse,
  type CreateInvitationResponse,
  type InvitationPreviewResponse,
  WORKSPACE_SEAT_LIMIT,
  type WorkspaceDetailResponse,
  type WorkspaceListResponse,
  type WorkspaceMembersResponse,
  createInvitationInputSchema,
  createWorkspaceInputSchema,
  deleteWorkspaceInputSchema,
  updateWorkspaceInputSchema,
} from "@tasuori/shared";
import { and, asc, eq, gt } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Hono } from "hono";
import { requireAuth, requireVerifiedUser } from "../auth/middleware.ts";
import { markEmailVerified } from "../auth/users.ts";
import type { AppDeps, AppEnv } from "../context.ts";
import { users, workspaceInvitations, workspaceMembers, workspaces } from "../db/schema.ts";
import { DAY, addMilliseconds } from "../lib/clock.ts";
import { getClientIp } from "../lib/client-ip.ts";
import { isUniqueViolation } from "../lib/db-errors.ts";
import { ApiError, notFound } from "../lib/errors.ts";
import { RATE_LIMITS } from "../lib/rate-limit.ts";
import { generateToken, hashToken } from "../lib/token.ts";
import { jsonBody, parseTokenParam, parseUuidParam } from "../lib/validation.ts";
import { invitationMail } from "../mail/templates.ts";
import { toInvitationResponse, toMemberResponse, toWorkspaceResponse } from "../responses.ts";
import {
  acceptInvitationInTransaction,
  countMembers,
  countPendingInvitations,
  expireStaleInvitations,
  findUsableInvitation,
  getMemberWorkspace,
  invitationInvalid,
  isWorkspaceMember,
  lockWorkspace,
} from "./service.ts";

// チーム・招待 /api（仕様書 05 チームへの招待・メンバーとチームの管理 / 09 サーバーの処理とAPI）
// 所属するメンバーは全員が同じ管理権限を持つ。所属していないチームは存在を明かさず 404 にする。

const INVITATION_TTL_MS = DAY;

const seatLimitReached = () =>
  new ApiError(
    409,
    "SEAT_LIMIT_REACHED",
    `チームの定員（所属と招待の合計 ${WORKSPACE_SEAT_LIMIT} 人）に達しています`,
  );

export const createWorkspaceRoutes = (deps: AppDeps) => {
  const { db, clock, config, mailer, rateLimiter } = deps;

  return (
    new Hono<AppEnv>()
      /** 所属チーム一覧（参加日時の順） */
      .get("/workspaces", async (c) => {
        const { user } = requireVerifiedUser(c);
        const rows = await db
          .select({ workspace: workspaces })
          .from(workspaces)
          .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, workspaces.id))
          .where(eq(workspaceMembers.userId, user.id))
          .orderBy(asc(workspaceMembers.joinedAt), asc(workspaces.id));
        return c.json<WorkspaceListResponse>({
          workspaces: rows.map((row) => toWorkspaceResponse(row.workspace)),
        });
      })

      /** チーム作成。作成者はそのまま所属する。 */
      .post("/workspaces", jsonBody(createWorkspaceInputSchema), async (c) => {
        const { user } = requireVerifiedUser(c);
        const { name, prefix } = c.req.valid("json");
        const now = clock.now();
        const workspace = await db.transaction(async (tx) => {
          const [created] = await tx
            .insert(workspaces)
            .values({ name, prefix, createdAt: now, updatedAt: now })
            .returning();
          await tx
            .insert(workspaceMembers)
            .values({ workspaceId: created!.id, userId: user.id, joinedAt: now });
          return created!;
        });
        deps.sync.memberAdded(workspace.id, user.id);
        return c.json<WorkspaceDetailResponse>({ workspace: toWorkspaceResponse(workspace) }, 201);
      })

      /** チーム名・接頭辞の変更。接頭辞を変えても発行済みのタスク ID は変わらない。 */
      .patch("/workspaces/:workspaceId", jsonBody(updateWorkspaceInputSchema), async (c) => {
        const { user } = requireVerifiedUser(c);
        const workspaceId = parseUuidParam(c.req.param("workspaceId"));
        await getMemberWorkspace(db, workspaceId, user.id);
        const { name, prefix } = c.req.valid("json");
        const [updated] = await db
          .update(workspaces)
          .set({
            ...(name !== undefined && { name }),
            ...(prefix !== undefined && { prefix }),
            updatedAt: clock.now(),
          })
          .where(eq(workspaces.id, workspaceId))
          .returning();
        if (!updated) throw notFound("チームが見つかりません");
        return c.json<WorkspaceDetailResponse>({ workspace: toWorkspaceResponse(updated) });
      })

      /** チーム削除。チーム名の手入力による確認が必要。所属・招待・タスクの文書もすべて削除する。 */
      .delete("/workspaces/:workspaceId", jsonBody(deleteWorkspaceInputSchema), async (c) => {
        const { user } = requireVerifiedUser(c);
        const workspaceId = parseUuidParam(c.req.param("workspaceId"));
        const { confirmName } = c.req.valid("json");
        await db.transaction(async (tx) => {
          const workspace = await getMemberWorkspace(tx, workspaceId, user.id);
          if (workspace.name !== confirmName) {
            throw new ApiError(
              400,
              "WORKSPACE_NAME_MISMATCH",
              "確認のため、チーム名を正確に入力してください",
            );
          }
          await lockWorkspace(tx, workspaceId);
          await tx.delete(workspaces).where(eq(workspaces.id, workspaceId));
        });
        await deps.sync.workspaceDeleted(workspaceId);
        return c.body(null, 204);
      })

      /** 所属メンバー・有効な招待・使用枠 */
      .get("/workspaces/:workspaceId/members", async (c) => {
        const { user } = requireVerifiedUser(c);
        const workspaceId = parseUuidParam(c.req.param("workspaceId"));
        await getMemberWorkspace(db, workspaceId, user.id);
        const now = clock.now();

        const members = await db
          .select({
            userId: users.id,
            email: users.email,
            displayName: users.displayName,
            avatarColor: users.avatarColor,
            avatarImage: users.avatarImage,
            joinedAt: workspaceMembers.joinedAt,
          })
          .from(workspaceMembers)
          .innerJoin(users, eq(users.id, workspaceMembers.userId))
          .where(eq(workspaceMembers.workspaceId, workspaceId))
          .orderBy(asc(workspaceMembers.joinedAt), asc(users.id));

        const inviters = alias(users, "inviters");
        const invitations = await db
          .select({
            id: workspaceInvitations.id,
            email: workspaceInvitations.email,
            invitedById: inviters.id,
            invitedByName: inviters.displayName,
            expiresAt: workspaceInvitations.expiresAt,
            createdAt: workspaceInvitations.createdAt,
          })
          .from(workspaceInvitations)
          .leftJoin(inviters, eq(inviters.id, workspaceInvitations.invitedBy))
          .where(
            and(
              eq(workspaceInvitations.workspaceId, workspaceId),
              eq(workspaceInvitations.status, "pending"),
              gt(workspaceInvitations.expiresAt, now),
            ),
          )
          .orderBy(asc(workspaceInvitations.createdAt));

        const used = members.length + invitations.length;
        return c.json<WorkspaceMembersResponse>({
          members: members.map(toMemberResponse),
          invitations: invitations.map(toInvitationResponse),
          seats: {
            limit: WORKSPACE_SEAT_LIMIT,
            members: members.length,
            pendingInvitations: invitations.length,
            available: Math.max(0, WORKSPACE_SEAT_LIMIT - used),
          },
        });
      })

      /**
       * 自分の脱退・他メンバーの除名。担当していたタスクは未割当に戻し、接続中の端末からのアクセスを切る。
       * 最後の 1 人は脱退できない（チーム削除へ案内する）。
       */
      .delete("/workspaces/:workspaceId/members/:userId", async (c) => {
        const { user } = requireVerifiedUser(c);
        const workspaceId = parseUuidParam(c.req.param("workspaceId"));
        const targetUserId = parseUuidParam(c.req.param("userId"));
        await db.transaction(async (tx) => {
          await getMemberWorkspace(tx, workspaceId, user.id);
          await lockWorkspace(tx, workspaceId);
          if (!(await isWorkspaceMember(tx, workspaceId, targetUserId)))
            throw notFound("メンバーが見つかりません");
          if ((await countMembers(tx, workspaceId)) <= 1) {
            throw new ApiError(
              409,
              "LAST_MEMBER",
              "最後のメンバーは脱退できません。チームを削除してください",
            );
          }
          await tx
            .delete(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, workspaceId),
                eq(workspaceMembers.userId, targetUserId),
              ),
            );
        });
        await deps.sync.memberRemoved(workspaceId, targetUserId);
        return c.body(null, 204);
      })

      /**
       * 宛先を指定した招待。招待 URL は 24 時間・1 回限り。
       * 既存メンバーと有効な招待先への重複送信はできない。所属と有効な招待の合計が定員に達していれば招待できない。
       */
      .post(
        "/workspaces/:workspaceId/invitations",
        jsonBody(createInvitationInputSchema),
        async (c) => {
          const { user } = requireVerifiedUser(c);
          const workspaceId = parseUuidParam(c.req.param("workspaceId"));
          await getMemberWorkspace(db, workspaceId, user.id);
          rateLimiter.consume(`invitation:user:${user.id}`, RATE_LIMITS.invitationPerUser);
          const { email } = c.req.valid("json");
          const now = clock.now();
          const token = generateToken();

          const create = () =>
            db.transaction(async (tx) => {
              const workspace = await lockWorkspace(tx, workspaceId);
              if (!workspace) throw notFound("チームが見つかりません");
              await expireStaleInvitations(tx, workspaceId, now);

              const [member] = await tx
                .select({ userId: users.id })
                .from(workspaceMembers)
                .innerJoin(users, eq(users.id, workspaceMembers.userId))
                .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(users.email, email)));
              if (member)
                throw new ApiError(
                  409,
                  "ALREADY_MEMBER",
                  "このメールアドレスの利用者はすでに所属しています",
                );

              const [pending] = await tx
                .select({ id: workspaceInvitations.id })
                .from(workspaceInvitations)
                .where(
                  and(
                    eq(workspaceInvitations.workspaceId, workspaceId),
                    eq(workspaceInvitations.email, email),
                    eq(workspaceInvitations.status, "pending"),
                  ),
                );
              if (pending)
                throw new ApiError(
                  409,
                  "ALREADY_INVITED",
                  "このメールアドレスには有効な招待を送信済みです",
                );

              const used =
                (await countMembers(tx, workspaceId)) +
                (await countPendingInvitations(tx, workspaceId, now));
              if (used >= WORKSPACE_SEAT_LIMIT) throw seatLimitReached();

              const [invitation] = await tx
                .insert(workspaceInvitations)
                .values({
                  workspaceId,
                  email,
                  tokenHash: hashToken(token),
                  invitedBy: user.id,
                  expiresAt: addMilliseconds(now, INVITATION_TTL_MS),
                  createdAt: now,
                })
                .returning();
              return { workspace, invitation: invitation! };
            });

          let created: Awaited<ReturnType<typeof create>>;
          try {
            created = await create();
          } catch (error) {
            if (isUniqueViolation(error)) {
              throw new ApiError(
                409,
                "ALREADY_INVITED",
                "このメールアドレスには有効な招待を送信済みです",
              );
            }
            throw error;
          }

          try {
            await mailer.send(
              invitationMail({
                appUrl: config.appUrl,
                to: email,
                workspaceName: created.workspace.name,
                inviterName: user.displayName,
                token,
              }),
            );
          } catch (error) {
            // 送れなかった招待は枠を占有しないよう取り消す（招待の再送機能は設けない）
            console.error("[workspaces] failed to send invitation mail", error);
            await db
              .update(workspaceInvitations)
              .set({ status: "revoked" })
              .where(eq(workspaceInvitations.id, created.invitation.id));
            throw new ApiError(502, "MAIL_DELIVERY_FAILED", "招待メールを送信できませんでした");
          }

          return c.json<CreateInvitationResponse>(
            {
              invitation: toInvitationResponse({
                ...created.invitation,
                invitedById: user.id,
                invitedByName: user.displayName,
              }),
            },
            201,
          );
        },
      )

      /** 保留中の招待の取り消し */
      .delete("/workspaces/:workspaceId/invitations/:invitationId", async (c) => {
        const { user } = requireVerifiedUser(c);
        const workspaceId = parseUuidParam(c.req.param("workspaceId"));
        const invitationId = parseUuidParam(c.req.param("invitationId"));
        await db.transaction(async (tx) => {
          await getMemberWorkspace(tx, workspaceId, user.id);
          await lockWorkspace(tx, workspaceId);
          const revoked = await tx
            .update(workspaceInvitations)
            .set({ status: "revoked" })
            .where(
              and(
                eq(workspaceInvitations.id, invitationId),
                eq(workspaceInvitations.workspaceId, workspaceId),
                eq(workspaceInvitations.status, "pending"),
              ),
            )
            .returning({ id: workspaceInvitations.id });
          if (revoked.length === 0) throw notFound("招待が見つかりません");
        });
        return c.body(null, 204);
      })

      /** 招待情報の参照（ログイン不要・状態は変えない）。無効な招待は 404。 */
      .get("/invitations/:token", async (c) => {
        rateLimiter.consume(
          `token:ip:${getClientIp(c, config.trustProxy)}`,
          RATE_LIMITS.tokenPerIp,
        );
        const token = parseTokenParam(c.req.param("token"));
        const found = token ? await findUsableInvitation(db, token, clock.now()) : null;
        if (!found) throw invitationInvalid();
        const [account] = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, found.invitation.email));
        return c.json<InvitationPreviewResponse>({
          workspace: { id: found.workspace.id, name: found.workspace.name },
          email: found.invitation.email,
          invitedByName: found.inviterName,
          expiresAt: found.invitation.expiresAt.toISOString(),
          hasAccount: account !== undefined,
        });
      })

      /**
       * 宛先を検証して参加を確定する。既存ユーザーは招待先と同じメールでログインしている必要がある。
       * 招待 URL を開けたことでメールの受信を確認できるため、未確認の利用者は確認済みにする。
       */
      .post("/invitations/:token/accept", async (c) => {
        const { user } = requireAuth(c);
        rateLimiter.consume(
          `token:ip:${getClientIp(c, config.trustProxy)}`,
          RATE_LIMITS.tokenPerIp,
        );
        const token = parseTokenParam(c.req.param("token"));
        const now = clock.now();
        const found = token ? await findUsableInvitation(db, token, now) : null;
        if (!found) throw invitationInvalid();
        if (found.invitation.email !== user.email) {
          throw new ApiError(
            403,
            "INVITATION_EMAIL_MISMATCH",
            `招待先（${found.invitation.email}）とは別のアカウントでログインしています。招待先のアカウントに切り替えてください`,
          );
        }
        const workspace = await db.transaction(async (tx) => {
          const joined = await acceptInvitationInTransaction(tx, {
            invitationId: found.invitation.id,
            workspaceId: found.workspace.id,
            userId: user.id,
            now,
          });
          await markEmailVerified(tx, user.id, now);
          return joined;
        });
        deps.sync.memberAdded(workspace.id, user.id);
        return c.json<AcceptInvitationResponse>({ workspace: toWorkspaceResponse(workspace) });
      })
  );
};
