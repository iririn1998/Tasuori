import * as v from "valibot";

export const AVATAR_MIME_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

export const AVATAR_MAX_SIZE_MB = 10;

export const avatarSchema = v.pipe(
  v.file(),
  v.mimeType(AVATAR_MIME_TYPES, "PNG・JPEG・GIF・WebP の画像を選んでください。"),
  v.maxSize(
    AVATAR_MAX_SIZE_MB * 1000 * 1000,
    `${AVATAR_MAX_SIZE_MB}MB 以下の画像を選んでください。`,
  ),
);
