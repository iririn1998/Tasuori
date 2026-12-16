import {
  AVATAR_COLORS,
  type AuthUserResponse,
  type SignupResponse,
  changePasswordInputSchema,
  loginInputSchema,
  passwordResetConfirmInputSchema,
  passwordResetRequestInputSchema,
  signupInputSchema,
  updateProfileInputSchema,
  verifyEmailInputSchema,
} from "@tasuori/shared";
import { and, eq, gt, isNull } from "drizzle-orm";
import { Hono } from "hono";
import type { AppDeps, AppEnv, UserRow } from "../context.ts";
import { emailVerificationTokens, passwordResetTokens, users } from "../db/schema.ts";
import type { Db } from "../db/types.ts";
import { assertValidAvatarImage } from "../lib/avatar.ts";
import { DAY, HOUR, addMilliseconds } from "../lib/clock.ts";
import { getClientIp } from "../lib/client-ip.ts";
import { isUniqueViolation } from "../lib/db-errors.ts";
import { ApiError, invalidToken } from "../lib/errors.ts";
import { hashPassword, verifyDummyPassword, verifyPassword } from "../lib/password.ts";
import { RATE_LIMITS } from "../lib/rate-limit.ts";
import { generateToken, hashToken } from "../lib/token.ts";
import { jsonBody } from "../lib/validation.ts";
import { passwordResetMail, verificationMail } from "../mail/templates.ts";
import { toUserResponse, toWorkspaceResponse } from "../responses.ts";
import {
  acceptInvitationInTransaction,
  findUsableInvitation,
  invitationInvalid,
} from "../workspaces/service.ts";
import { requireAuth } from "./middleware.ts";
import { markEmailVerified } from "./users.ts";
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  deleteUserSessions,
  setSessionCookie,
} from "./session.ts";

// アカウント /api/auth（仕様書 05 アカウント / 09 サーバーの処理とAPI）

const EMAIL_VERIFICATION_TTL_MS = DAY;
const PASSWORD_RESET_TTL_MS = HOUR;

const emailTaken = () =>
  new ApiError(409, "EMAIL_TAKEN", "このメールアドレスはすでに登録されています");
const mailDeliveryFailed = () =>
  new ApiError(
    502,
    "MAIL_DELIVERY_FAILED",
    "メールを送信できませんでした。しばらくしてから再度お試しください",
  );

/** 新しい確認トークンを発行する。未使用の古いトークンは無効にする。 */
const issueEmailVerificationToken = async (db: Db, userId: string, now: Date): Promise<string> => {
  const token = generateToken();
  await db
    .delete(emailVerificationTokens)
    .where(and(eq(emailVerificationTokens.userId, userId), isNull(emailVerificationTokens.usedAt)));
  await db.insert(emailVerificationTokens).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: addMilliseconds(now, EMAIL_VERIFICATION_TTL_MS),
    createdAt: now,
  });
  return token;
};

const pickAvatarColor = (): string =>
  AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]!;

export const createAuthRoutes = (deps: AppDeps) => {
  const { db, clock, config, mailer, rateLimiter, background } = deps;
  const clientIp = (c: Parameters<typeof getClientIp>[0]) => getClientIp(c, config.trustProxy);

  const startSession = async (
    c: Parameters<typeof setSessionCookie>[0],
    userId: string,
    now: Date,
  ) => {
    const session = await createSession(db, userId, now);
    setSessionCookie(c, session.token, session.expiresAt, config.cookieSecure, now);
  };

  const sendVerificationMail = (user: UserRow, token: string) =>
    mailer.send(
      verificationMail({
        appUrl: config.appUrl,
        to: user.email,
        displayName: user.displayName,
        token,
      }),
    );

  return (
    new Hono<AppEnv>()
      /**
       * 新規登録。通常はメール確認待ちの状態でログインし、確認メールを送る。
       * 招待トークンを付けた場合は宛先と同じメールでのみ登録でき、メール確認済みとして参加する（確認メールは送らない）。
       */
      .post("/signup", jsonBody(signupInputSchema), async (c) => {
        rateLimiter.consume(`signup:ip:${clientIp(c)}`, RATE_LIMITS.signupPerIp);
        const input = c.req.valid("json");
        const now = clock.now();

        const invited = input.invitationToken
          ? await findUsableInvitation(db, input.invitationToken, now)
          : null;
        if (input.invitationToken && !invited) throw invitationInvalid();
        if (invited && invited.invitation.email !== input.email) {
          throw new ApiError(
            400,
            "INVITATION_EMAIL_MISMATCH",
            "招待されたメールアドレスで登録してください",
          );
        }

        const passwordHash = await hashPassword(input.password);
        const newUser = {
          email: input.email,
          passwordHash,
          displayName: input.displayName,
          avatarColor: pickAvatarColor(),
          emailVerifiedAt: invited ? now : null,
          createdAt: now,
          updatedAt: now,
        };

        let result: {
          user: UserRow;
          verificationToken: string | null;
          workspace: SignupResponse["workspace"];
        };
        try {
          result = await db.transaction(async (tx) => {
            const [existing] = await tx
              .select({ id: users.id })
              .from(users)
              .where(eq(users.email, input.email));
            if (existing) throw emailTaken();
            const [user] = await tx.insert(users).values(newUser).returning();
            if (invited) {
              const workspace = await acceptInvitationInTransaction(tx, {
                invitationId: invited.invitation.id,
                workspaceId: invited.workspace.id,
                userId: user!.id,
                now,
              });
              return {
                user: user!,
                verificationToken: null,
                workspace: toWorkspaceResponse(workspace),
              };
            }
            const verificationToken = await issueEmailVerificationToken(tx, user!.id, now);
            return { user: user!, verificationToken, workspace: null };
          });
        } catch (error) {
          if (isUniqueViolation(error)) throw emailTaken();
          throw error;
        }

        await startSession(c, result.user.id, now);
        if (invited) deps.sync.memberAdded(invited.workspace.id, result.user.id);
        if (result.verificationToken) {
          const { user, verificationToken } = result;
          background.run(
            () => sendVerificationMail(user, verificationToken),
            "send verification mail",
          );
        }
        return c.json<SignupResponse>(
          { user: toUserResponse(result.user), workspace: result.workspace },
          201,
        );
      })

      /** メール確認。確認 URL は 24 時間・1 回限り。別の端末で開いてもよいのでログインは不要。 */
      .post("/verify-email", jsonBody(verifyEmailInputSchema), async (c) => {
        rateLimiter.consume(`token:ip:${clientIp(c)}`, RATE_LIMITS.tokenPerIp);
        const { token } = c.req.valid("json");
        const now = clock.now();
        await db.transaction(async (tx) => {
          const [row] = await tx
            .update(emailVerificationTokens)
            .set({ usedAt: now })
            .where(
              and(
                eq(emailVerificationTokens.tokenHash, hashToken(token)),
                isNull(emailVerificationTokens.usedAt),
                gt(emailVerificationTokens.expiresAt, now),
              ),
            )
            .returning({ userId: emailVerificationTokens.userId });
          if (!row) throw invalidToken();
          await markEmailVerified(tx, row.userId, now);
        });
        return c.body(null, 204);
      })

      /** 確認待ち画面からの確認メールの再送 */
      .post("/verify-email/resend", async (c) => {
        const { user } = requireAuth(c);
        if (user.emailVerifiedAt !== null) {
          throw new ApiError(409, "EMAIL_ALREADY_VERIFIED", "メールアドレスは確認済みです");
        }
        rateLimiter.consume(`verify-resend:user:${user.id}`, RATE_LIMITS.verifyEmailResendPerUser);
        const token = await issueEmailVerificationToken(db, user.id, clock.now());
        try {
          await sendVerificationMail(user, token);
        } catch (error) {
          console.error("[auth] failed to send verification mail", error);
          throw mailDeliveryFailed();
        }
        return c.body(null, 204);
      })

      .post("/login", jsonBody(loginInputSchema), async (c) => {
        const { email, password } = c.req.valid("json");
        rateLimiter.consume(`login:ip:${clientIp(c)}`, RATE_LIMITS.loginPerIp);
        rateLimiter.consume(`login:email:${email}`, RATE_LIMITS.loginPerEmail);

        const [user] = await db.select().from(users).where(eq(users.email, email));
        const valid = user
          ? await verifyPassword(password, user.passwordHash)
          : await verifyDummyPassword(password);
        if (!user || !valid) {
          throw new ApiError(
            401,
            "INVALID_CREDENTIALS",
            "メールアドレスまたはパスワードが正しくありません",
          );
        }
        await startSession(c, user.id, clock.now());
        return c.json<AuthUserResponse>({ user: toUserResponse(user) });
      })

      /** ログアウト。このセッションの同期接続も切る（端末データの消去は画面側で行う）。 */
      .post("/logout", async (c) => {
        const auth = c.get("auth");
        if (auth) {
          await deleteSession(db, auth.session.id);
          deps.sync.revokeSessions([auth.session.id]);
        }
        clearSessionCookie(c, config.cookieSecure);
        return c.body(null, 204);
      })

      .get("/me", (c) => {
        const { user } = requireAuth(c);
        return c.json<AuthUserResponse>({ user: toUserResponse(user) });
      })

      /** パスワード再設定の申請。登録の有無が分からないよう、常に同じ応答を返す。 */
      .post("/password-reset/request", jsonBody(passwordResetRequestInputSchema), (c) => {
        const { email } = c.req.valid("json");
        rateLimiter.consume(
          `password-reset:ip:${clientIp(c)}`,
          RATE_LIMITS.passwordResetRequestPerIp,
        );
        rateLimiter.consume(
          `password-reset:email:${email}`,
          RATE_LIMITS.passwordResetRequestPerEmail,
        );

        const now = clock.now();
        // 応答時間から登録の有無が分からないよう、DB の処理とメール送信は応答後に行う
        background.run(async () => {
          const [user] = await db.select().from(users).where(eq(users.email, email));
          if (!user) return;
          const token = generateToken();
          await db.transaction(async (tx) => {
            await tx
              .delete(passwordResetTokens)
              .where(
                and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)),
              );
            await tx.insert(passwordResetTokens).values({
              userId: user.id,
              tokenHash: hashToken(token),
              expiresAt: addMilliseconds(now, PASSWORD_RESET_TTL_MS),
              createdAt: now,
            });
          });
          await mailer.send(
            passwordResetMail({
              appUrl: config.appUrl,
              to: user.email,
              displayName: user.displayName,
              token,
            }),
          );
        }, "password reset request");
        return c.body(null, 202);
      })

      /** パスワード再設定の確定。再設定 URL は 1 時間・1 回限り。既存のセッションはすべて失効させる。 */
      .post("/password-reset/confirm", jsonBody(passwordResetConfirmInputSchema), async (c) => {
        rateLimiter.consume(`token:ip:${clientIp(c)}`, RATE_LIMITS.tokenPerIp);
        const { token, password } = c.req.valid("json");
        const passwordHash = await hashPassword(password);
        const now = clock.now();
        const revokedSessionIds = await db.transaction(async (tx) => {
          const [row] = await tx
            .update(passwordResetTokens)
            .set({ usedAt: now })
            .where(
              and(
                eq(passwordResetTokens.tokenHash, hashToken(token)),
                isNull(passwordResetTokens.usedAt),
                gt(passwordResetTokens.expiresAt, now),
              ),
            )
            .returning({ userId: passwordResetTokens.userId });
          if (!row) throw invalidToken();
          await tx
            .update(users)
            .set({ passwordHash, updatedAt: now })
            .where(eq(users.id, row.userId));
          // 再設定メールを受け取れたので、メールアドレスの確認も済んだものとする
          await markEmailVerified(tx, row.userId, now);
          return deleteUserSessions(tx, row.userId);
        });
        deps.sync.revokeSessions(revokedSessionIds);
        clearSessionCookie(c, config.cookieSecure);
        return c.body(null, 204);
      })

      /** 表示名・アバター（画像、またはイニシャルの色）の変更 */
      .patch("/profile", jsonBody(updateProfileInputSchema), async (c) => {
        const { user } = requireAuth(c);
        const input = c.req.valid("json");
        if (typeof input.avatarImage === "string") assertValidAvatarImage(input.avatarImage);
        const [updated] = await db
          .update(users)
          .set({
            ...(input.displayName !== undefined && { displayName: input.displayName }),
            ...(input.avatarColor !== undefined && { avatarColor: input.avatarColor }),
            ...(input.avatarImage !== undefined && { avatarImage: input.avatarImage }),
            updatedAt: clock.now(),
          })
          .where(eq(users.id, user.id))
          .returning();
        return c.json<AuthUserResponse>({ user: toUserResponse(updated!) });
      })

      /** パスワード変更。この端末以外のセッションは失効させる。 */
      .patch("/password", jsonBody(changePasswordInputSchema), async (c) => {
        const { user, session } = requireAuth(c);
        rateLimiter.consume(`password-change:user:${user.id}`, RATE_LIMITS.loginPerEmail);
        const { currentPassword, newPassword } = c.req.valid("json");
        if (!(await verifyPassword(currentPassword, user.passwordHash))) {
          throw new ApiError(400, "INVALID_CREDENTIALS", "現在のパスワードが正しくありません", {
            issues: [{ path: "currentPassword", message: "現在のパスワードが正しくありません" }],
          });
        }
        const passwordHash = await hashPassword(newPassword);
        const revokedSessionIds = await db.transaction(async (tx) => {
          await tx
            .update(users)
            .set({ passwordHash, updatedAt: clock.now() })
            .where(eq(users.id, user.id));
          return deleteUserSessions(tx, user.id, session.id);
        });
        deps.sync.revokeSessions(revokedSessionIds);
        return c.body(null, 204);
      })
  );
};
