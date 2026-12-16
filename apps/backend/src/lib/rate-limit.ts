import type { Clock } from "./clock.ts";
import { ApiError } from "./errors.ts";

// ログイン・再設定・招待送信などの回数制限（仕様書 09 認証・整合性の確認）。
// 1 プロセスで動かす前提で、メモリ上の直近の試行時刻から判定する（スライディングウィンドウ）。

export type RateLimitRule = { limit: number; windowMs: number };

export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private lastSweep = 0;
  private readonly clock: Clock;

  constructor(clock: Clock) {
    this.clock = clock;
  }

  /** 1 回分を消費する。上限を超えていれば 429 の ApiError を投げる。 */
  consume(key: string, rule: RateLimitRule): void {
    const now = this.clock.now().getTime();
    this.sweep(now, rule.windowMs);
    const recent = (this.hits.get(key) ?? []).filter((time) => now - time < rule.windowMs);
    if (recent.length >= rule.limit) {
      this.hits.set(key, recent);
      const retryAfter = Math.max(1, Math.ceil((recent[0]! + rule.windowMs - now) / 1000));
      throw new ApiError(
        429,
        "RATE_LIMITED",
        "試行回数が上限に達しました。しばらくしてから再度お試しください",
        {
          headers: { "Retry-After": String(retryAfter) },
        },
      );
    }
    recent.push(now);
    this.hits.set(key, recent);
  }

  /** 古い記録を定期的に捨て、メモリが増え続けないようにする */
  private sweep(now: number, windowMs: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    const maxWindow = Math.max(windowMs, 24 * 60 * 60 * 1000);
    for (const [key, times] of this.hits) {
      if (times.every((time) => now - time >= maxWindow)) this.hits.delete(key);
    }
  }
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const RATE_LIMITS = {
  loginPerIp: { limit: 30, windowMs: 15 * MINUTE },
  loginPerEmail: { limit: 10, windowMs: 15 * MINUTE },
  signupPerIp: { limit: 10, windowMs: HOUR },
  verifyEmailResendPerUser: { limit: 5, windowMs: HOUR },
  passwordResetRequestPerIp: { limit: 10, windowMs: HOUR },
  passwordResetRequestPerEmail: { limit: 3, windowMs: HOUR },
  tokenPerIp: { limit: 30, windowMs: 15 * MINUTE },
  invitationPerUser: { limit: 20, windowMs: HOUR },
} as const satisfies Record<string, RateLimitRule>;
