import { randomFillSync } from "node:crypto";

/** UUID v7（先頭 48 ビットがミリ秒の時刻）。作成順に並ぶため索引の局所性が良い。 */
export const uuidv7 = (now: number = Date.now()): string => {
  const bytes = randomFillSync(new Uint8Array(16));
  let timestamp = BigInt(now);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = Number(timestamp & 0xffn);
    timestamp >>= 8n;
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Buffer.from(bytes).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
