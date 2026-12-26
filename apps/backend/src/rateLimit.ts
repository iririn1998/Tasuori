import { defineMiddleware } from "hono/handler";
import type { UserEnv } from "./auth/requireUser.ts";

export type RateLimiter = { attempt: (key: string) => boolean };

export const HOUR = 60 * 60 * 1000;

// ユーザーごとの回数制限（4.2）。サーバーは 1 台の前提で、メモリー上で数える
export const RATE_LIMITS = {
  workspaceCreation: { limit: 5, windowMs: HOUR },
  invitation: { limit: 20, windowMs: HOUR },
};

// 直近 windowMs の間に limit 回まで通す。断った回は数えないので、記録は 1 人あたり limit 件までで済む
export const createRateLimiter = ({
  limit,
  windowMs,
  now = Date.now,
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter => {
  const attempts = new Map<string, number[]>();
  let lastSweep = now();

  const sweep = (current: number) => {
    for (const [key, times] of attempts) {
      if (times.every((time) => time <= current - windowMs)) {
        attempts.delete(key);
      }
    }
    lastSweep = current;
  };

  return {
    attempt: (key) => {
      const current = now();
      if (current - lastSweep >= windowMs) {
        sweep(current);
      }
      const recent = (attempts.get(key) ?? []).filter((time) => time > current - windowMs);
      if (recent.length >= limit) {
        return false;
      }
      attempts.set(key, [...recent, current]);
      return true;
    },
  };
};

export const rateLimit = (limiter: RateLimiter) =>
  defineMiddleware<UserEnv>(async (c, next) => {
    if (!limiter.attempt(c.var.userId)) {
      return c.json({ error: "Too Many Requests" }, 429);
    }
    await next();
  });
