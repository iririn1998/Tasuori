import * as v from "valibot";

export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;

export const AVATAR_MAX_SIZE_MB = 10;

export const avatarSchema = v.pipe(
  v.file(),
  v.mimeType(AVATAR_MIME_TYPES, "JPEG・PNG・GIF・WebP の画像を選択してください。"),
  v.maxSize(
    AVATAR_MAX_SIZE_MB * 1024 * 1024,
    `画像は ${AVATAR_MAX_SIZE_MB} MB 以内のものを選択してください。`,
  ),
);
