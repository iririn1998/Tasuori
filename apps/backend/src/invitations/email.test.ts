import { describe, expect, it } from "vitest";
import { hashEmail, maskEmail, normalizeEmail } from "./email.ts";

const key = Buffer.alloc(32, 1);

describe("normalizeEmail", () => {
  it("前後の空白を除き、小文字にする", () => {
    expect(normalizeEmail("  Taro@Example.COM ")).toBe("taro@example.com");
  });
});

describe("hashEmail", () => {
  it("HMAC-SHA256 を 16 進数で返す", () => {
    expect(hashEmail(key, "taro@example.com")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("大文字と前後の空白の違いは、同じハッシュになる", () => {
    expect(hashEmail(key, " Taro@Example.com")).toBe(hashEmail(key, "taro@example.com"));
  });

  it("鍵が違えば、別のハッシュになる", () => {
    expect(hashEmail(Buffer.alloc(32, 2), "taro@example.com")).not.toBe(
      hashEmail(key, "taro@example.com"),
    );
  });
});

describe("maskEmail", () => {
  it.each([
    ["taro@example.com", "ta***@example.com"],
    ["abc@example.com", "ab***@example.com"],
    ["ab@example.com", "a***@example.com"],
    ["a@example.com", "***@example.com"],
    ["たろう@example.com", "たろ***@example.com"],
  ])("%s は %s にする", (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });
});
