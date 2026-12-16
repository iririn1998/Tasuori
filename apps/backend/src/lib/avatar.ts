import { AVATAR_IMAGE_MAX_BYTES } from "@tasuori/shared";
import { ApiError } from "./errors.ts";

const SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
  "image/png": (bytes) =>
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/webp": (bytes) =>
    bytes.subarray(0, 4).toString("latin1") === "RIFF" &&
    bytes.subarray(8, 12).toString("latin1") === "WEBP",
};

/** アバター画像の data URL を確認する。宣言した形式と中身が一致し、上限以内であること。 */
export const assertValidAvatarImage = (dataUrl: string): void => {
  const match = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  const bytes = match ? Buffer.from(match[2]!, "base64") : Buffer.alloc(0);
  const matchesSignature = match ? SIGNATURES[match[1]!]?.(bytes) === true : false;
  if (!matchesSignature || bytes.length > AVATAR_IMAGE_MAX_BYTES) {
    throw new ApiError(
      400,
      "VALIDATION_FAILED",
      "画像は 100KB 以下の PNG・JPEG・WebP にしてください",
      {
        issues: [{ path: "avatarImage", message: "画像の形式または大きさが正しくありません" }],
      },
    );
  }
};
