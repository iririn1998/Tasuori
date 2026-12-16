import { createHash, randomBytes } from "node:crypto";

// セッション・確認・再設定・招待のトークンは乱数で作り、DB にはハッシュだけを保存する（仕様書 09）。

/** URL や Cookie に入れられる 256 ビットの乱数（base64url） */
export const generateToken = (): string => randomBytes(32).toString("base64url");

export const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");
