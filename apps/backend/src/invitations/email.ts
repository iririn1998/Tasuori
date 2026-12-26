import { createHmac } from "node:crypto";

// 招待するときと、招待された人のメールアドレスと照らし合わせるときで、同じ形にそろえる
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

// DB にはメールアドレスを置かず、鍵付きのハッシュだけを置く
export const hashEmail = (key: Buffer, email: string) =>
  createHmac("sha256", key).update(normalizeEmail(email)).digest("hex");

// 招待した側に見せる伏せ字。ドメインは残し、元の文字数が分からないよう * の数は変えない
export const maskEmail = (email: string) => {
  const at = email.lastIndexOf("@");
  const local = Array.from(email.slice(0, at));
  return `${local.slice(0, Math.min(local.length - 1, 2)).join("")}***${email.slice(at)}`;
};
