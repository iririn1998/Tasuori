import { and, eq, gt, lte, ne } from "drizzle-orm";
import type { Context } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import type { AuthState } from "../context.ts";
import { sessions, users } from "../db/schema.ts";
import type { Db } from "../db/types.ts";
import { DAY, addMilliseconds } from "../lib/clock.ts";
import { generateToken, hashToken } from "../lib/token.ts";

// セッションは HttpOnly・Secure 属性付き Cookie で扱い、DB にはトークンのハッシュだけを保存する（仕様書 09）。

export const SESSION_COOKIE_NAME = "tasuori_session";
const SESSION_TTL_MS = 30 * DAY;
/** 残りがこれを下回ったら期限を延ばす（使い続けている限りログインが続く） */
const SESSION_RENEW_THRESHOLD_MS = 15 * DAY;

export const createSession = async (
  db: Db,
  userId: string,
  now: Date,
): Promise<{ token: string; id: string; expiresAt: Date }> => {
  const token = generateToken();
  const expiresAt = addMilliseconds(now, SESSION_TTL_MS);
  const [session] = await db
    .insert(sessions)
    .values({ userId, tokenHash: hashToken(token), expiresAt, createdAt: now })
    .returning({ id: sessions.id });
  // 期限切れのセッションはログインのついでに片付ける
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, now)));
  return { token, id: session!.id, expiresAt };
};

export type ValidatedSession = AuthState & { renewed: boolean };

/** Cookie のトークンからセッションと利用者を取り出す。期限が近ければ延長する。 */
export const validateSessionToken = async (
  db: Db,
  token: string,
  now: Date,
): Promise<ValidatedSession | null> => {
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)));
  if (!row) return null;

  let expiresAt = row.session.expiresAt;
  let renewed = false;
  if (expiresAt.getTime() - now.getTime() < SESSION_RENEW_THRESHOLD_MS) {
    expiresAt = addMilliseconds(now, SESSION_TTL_MS);
    await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, row.session.id));
    renewed = true;
  }
  return { user: row.user, session: { id: row.session.id, expiresAt }, renewed };
};

export const findActiveSession = async (db: Db, sessionId: string, now: Date) => {
  const [row] = await db
    .select({ id: sessions.id, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, now)));
  return row ?? null;
};

export const deleteSession = async (db: Db, sessionId: string): Promise<void> => {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
};

/** 利用者のセッションを削除する（exceptSessionId は残す）。削除した ID を返す。 */
export const deleteUserSessions = async (
  db: Db,
  userId: string,
  exceptSessionId?: string,
): Promise<string[]> => {
  const rows = await db
    .delete(sessions)
    .where(
      exceptSessionId
        ? and(eq(sessions.userId, userId), ne(sessions.id, exceptSessionId))
        : eq(sessions.userId, userId),
    )
    .returning({ id: sessions.id });
  return rows.map((row) => row.id);
};

export const setSessionCookie = (
  c: Context,
  token: string,
  expiresAt: Date,
  secure: boolean,
  now: Date,
): void => {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "Lax",
    path: "/",
    maxAge: Math.floor((expiresAt.getTime() - now.getTime()) / 1000),
  });
};

export const clearSessionCookie = (c: Context, secure: boolean): void => {
  deleteCookie(c, SESSION_COOKIE_NAME, { httpOnly: true, secure, sameSite: "Lax", path: "/" });
};
