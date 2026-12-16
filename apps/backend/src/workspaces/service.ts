import { WORKSPACE_SEAT_LIMIT } from "@tasuori/shared";
import { and, count, eq, gt, lte } from "drizzle-orm";
import { users, workspaceInvitations, workspaceMembers, workspaces } from "../db/schema.ts";
import type { Db } from "../db/types.ts";
import { ApiError, notFound } from "../lib/errors.ts";
import { hashToken } from "../lib/token.ts";

// チーム・所属・招待の処理。招待の作成・受諾・取消はチームの行をロックして直列化する（仕様書 09）。

export type WorkspaceRow = typeof workspaces.$inferSelect;

/** 所属しているチームを取得する。所属していなければ存在を明かさないよう 404 にする。 */
export const getMemberWorkspace = async (
  db: Db,
  workspaceId: string,
  userId: string,
): Promise<WorkspaceRow> => {
  const [row] = await db
    .select({ workspace: workspaces })
    .from(workspaces)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(and(eq(workspaces.id, workspaceId), eq(workspaceMembers.userId, userId)));
  if (!row) throw notFound("チームが見つかりません");
  return row.workspace;
};

export const isWorkspaceMember = async (
  db: Db,
  workspaceId: string,
  userId: string,
): Promise<boolean> => {
  const [row] = await db
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)));
  return row !== undefined;
};

/** チームの行を FOR UPDATE でロックする（同じチームの招待・所属の変更を直列化する） */
export const lockWorkspace = async (tx: Db, workspaceId: string): Promise<WorkspaceRow | null> => {
  const [row] = await tx
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for("update");
  return row ?? null;
};

/**
 * チームの行をロックしてから、操作する利用者の所属を確かめる。トランザクションの中で呼ぶ。
 * ロックを待つ間に確定した除名・名前の変更を見落とさないよう、所属とチームの値は必ずロックの取得後に読む。
 * 所属していなければ存在を明かさないよう 404 にする。
 */
export const lockMemberWorkspace = async (
  tx: Db,
  workspaceId: string,
  userId: string,
): Promise<WorkspaceRow> => {
  const workspace = await lockWorkspace(tx, workspaceId);
  if (!workspace || !(await isWorkspaceMember(tx, workspaceId, userId)))
    throw notFound("チームが見つかりません");
  return workspace;
};

export const countMembers = async (tx: Db, workspaceId: string): Promise<number> => {
  const [row] = await tx
    .select({ value: count() })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId));
  return row?.value ?? 0;
};

/** 期限を過ぎた保留中の招待を expired にする（枠を戻す） */
export const expireStaleInvitations = async (
  tx: Db,
  workspaceId: string,
  now: Date,
): Promise<void> => {
  await tx
    .update(workspaceInvitations)
    .set({ status: "expired" })
    .where(
      and(
        eq(workspaceInvitations.workspaceId, workspaceId),
        eq(workspaceInvitations.status, "pending"),
        lte(workspaceInvitations.expiresAt, now),
      ),
    );
};

/** 保留中で期限前の招待の数（使用枠に数える） */
export const countPendingInvitations = async (
  tx: Db,
  workspaceId: string,
  now: Date,
): Promise<number> => {
  const [row] = await tx
    .select({ value: count() })
    .from(workspaceInvitations)
    .where(
      and(
        eq(workspaceInvitations.workspaceId, workspaceId),
        eq(workspaceInvitations.status, "pending"),
        gt(workspaceInvitations.expiresAt, now),
      ),
    );
  return row?.value ?? 0;
};

export type UsableInvitation = {
  invitation: typeof workspaceInvitations.$inferSelect;
  workspace: WorkspaceRow;
  inviterName: string | null;
};

/** トークンから、保留中で期限前の招待を探す。使用済み・取消済み・期限切れは null。 */
export const findUsableInvitation = async (
  db: Db,
  token: string,
  now: Date,
): Promise<UsableInvitation | null> => {
  const [row] = await db
    .select({
      invitation: workspaceInvitations,
      workspace: workspaces,
      inviterName: users.displayName,
    })
    .from(workspaceInvitations)
    .innerJoin(workspaces, eq(workspaces.id, workspaceInvitations.workspaceId))
    .leftJoin(users, eq(users.id, workspaceInvitations.invitedBy))
    .where(
      and(
        eq(workspaceInvitations.tokenHash, hashToken(token)),
        eq(workspaceInvitations.status, "pending"),
        gt(workspaceInvitations.expiresAt, now),
      ),
    );
  return row ?? null;
};

export const invitationInvalid = () =>
  new ApiError(
    404,
    "INVITATION_INVALID",
    "招待 URL が無効です。期限切れか、すでに使用・取り消しされています",
  );

/**
 * 招待を受諾して所属を登録する。トランザクションの中で呼ぶ。
 * 招待の消費と所属の登録を同時に確定する。予約済みの枠を使うので、所属 9 人＋この招待なら参加できる。
 */
export const acceptInvitationInTransaction = async (
  tx: Db,
  params: { invitationId: string; workspaceId: string; userId: string; now: Date },
): Promise<WorkspaceRow> => {
  const workspace = await lockWorkspace(tx, params.workspaceId);
  if (!workspace) throw invitationInvalid();

  const [invitation] = await tx
    .select({ id: workspaceInvitations.id })
    .from(workspaceInvitations)
    .where(
      and(
        eq(workspaceInvitations.id, params.invitationId),
        eq(workspaceInvitations.status, "pending"),
        gt(workspaceInvitations.expiresAt, params.now),
      ),
    );
  if (!invitation) throw invitationInvalid();

  await tx
    .update(workspaceInvitations)
    .set({ status: "accepted", acceptedAt: params.now })
    .where(eq(workspaceInvitations.id, params.invitationId));

  if (!(await isWorkspaceMember(tx, params.workspaceId, params.userId))) {
    // この招待の分は枠を予約済みなので、通常は上限を超えない。念のため所属数だけで確認する。
    if ((await countMembers(tx, params.workspaceId)) >= WORKSPACE_SEAT_LIMIT) {
      throw new ApiError(
        409,
        "SEAT_LIMIT_REACHED",
        `チームの定員（${WORKSPACE_SEAT_LIMIT} 人）に達しています`,
      );
    }
    await tx
      .insert(workspaceMembers)
      .values({ workspaceId: params.workspaceId, userId: params.userId, joinedAt: params.now });
  }
  return workspace;
};
