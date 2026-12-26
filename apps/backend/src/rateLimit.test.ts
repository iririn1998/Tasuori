import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rateLimit.ts";

const createClock = () => {
  let current = 0;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
};

describe("createRateLimiter", () => {
  it("同じキーは、期間内に limit 回まで通す", () => {
    const clock = createClock();
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: clock.now });

    expect([limiter.attempt("a"), limiter.attempt("a"), limiter.attempt("a")]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("キーごとに数える", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: createClock().now });

    expect(limiter.attempt("a")).toBe(true);
    expect(limiter.attempt("b")).toBe(true);
    expect(limiter.attempt("a")).toBe(false);
  });

  it("最初に通してから期間が過ぎた分だけ、また通す", () => {
    const clock = createClock();
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: clock.now });
    limiter.attempt("a");
    clock.advance(500);
    limiter.attempt("a");

    clock.advance(499);
    expect(limiter.attempt("a")).toBe(false);
    clock.advance(1);
    expect(limiter.attempt("a")).toBe(true);
    expect(limiter.attempt("a")).toBe(false);
  });

  it("断った回は数えない", () => {
    const clock = createClock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: clock.now });
    limiter.attempt("a");
    clock.advance(999);
    limiter.attempt("a");

    clock.advance(1);
    expect(limiter.attempt("a")).toBe(true);
  });

  it("期間が過ぎた記録を消しても、数え方は変わらない", () => {
    const clock = createClock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: clock.now });
    limiter.attempt("a");
    clock.advance(600);
    limiter.attempt("b");

    clock.advance(400);
    expect(limiter.attempt("b")).toBe(false);
    expect(limiter.attempt("a")).toBe(true);
  });
});
