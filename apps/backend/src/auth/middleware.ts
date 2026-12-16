import { tokenSchema } from "@tasuori/shared";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { AppDeps, AppEnv, AuthState } from "../context.ts";
import { ApiError, unauthenticated } from "../lib/errors.ts";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  setSessionCookie,
  validateSessionToken,
} from "./session.ts";

/** Cookie からセッションを読み、c.var.auth に入れる。期限を延長した場合は Cookie も更新する。 */
export const loadSession =
  (deps: AppDeps): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    let auth: AuthState | null = null;
    if (token !== undefined) {
      const now = deps.clock.now();
      const result = tokenSchema.safeParse(token).success
        ? await validateSessionToken(deps.db, token, now)
        : null;
      if (result) {
        auth = { user: result.user, session: result.session };
        if (result.renewed)
          setSessionCookie(c, token, result.session.expiresAt, deps.config.cookieSecure, now);
      } else {
        clearSessionCookie(c, deps.config.cookieSecure);
      }
    }
    c.set("auth", auth);
    await next();
  };

/** ログインが必要な処理。未ログインなら 401。 */
export const requireAuth = (c: Context<AppEnv>): AuthState => {
  const auth = c.get("auth");
  if (!auth) throw unauthenticated();
  return auth;
};

/** メール確認済みの利用者だけが使える処理（チームの利用など）。 */
export const requireVerifiedUser = (c: Context<AppEnv>): AuthState => {
  const auth = requireAuth(c);
  if (auth.user.emailVerifiedAt === null) {
    throw new ApiError(403, "EMAIL_NOT_VERIFIED", "メールアドレスの確認を完了してください");
  }
  return auth;
};
