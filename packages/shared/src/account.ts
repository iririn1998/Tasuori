import { z } from "zod";
import { colorSchema } from "./task.ts";

// アカウントの入力ルール（仕様書 05 アカウント / 09 アカウント /api/auth）

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const DISPLAY_NAME_MAX_LENGTH = 50;

/** アバター画像の上限（デコード後のバイト数）。端末側で縮小してから送る。 */
export const AVATAR_IMAGE_MAX_BYTES = 100 * 1024;
export const AVATAR_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

/** イニシャル表示に使う色の候補。登録時はこの中から割り当てる。 */
export const AVATAR_COLORS = [
  "#1F6F5C",
  "#2F5D8A",
  "#7A4E9C",
  "#A4572A",
  "#8A6D1F",
  "#9C3D54",
  "#3F7A2E",
  "#4B5563",
] as const;

/** メールアドレスは前後の空白を除いて小文字に統一する（重複登録を防ぐ）。 */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, {
    message: `パスワードは ${PASSWORD_MIN_LENGTH} 文字以上にしてください`,
  })
  .max(PASSWORD_MAX_LENGTH);

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, { message: "表示名を入力してください" })
  .max(DISPLAY_NAME_MAX_LENGTH);

/** 確認・再設定・招待のトークン（URL に入れる乱数） */
export const tokenSchema = z
  .string()
  .min(16)
  .max(256)
  .regex(/^[A-Za-z0-9_-]+$/);

const avatarImagePattern = new RegExp(
  `^data:(${AVATAR_IMAGE_MIME_TYPES.join("|")});base64,[A-Za-z0-9+/]+={0,2}$`,
);

/** アバター画像（data URL）。形式と大きさだけを確認し、中身はサーバーで再確認する。 */
export const avatarImageSchema = z
  .string()
  .max(Math.ceil((AVATAR_IMAGE_MAX_BYTES * 4) / 3) + 64)
  .regex(avatarImagePattern, { message: "画像は PNG・JPEG・WebP の data URL で指定してください" });

export const signupInputSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
  /** 招待から登録する場合の招待トークン。宛先と同じメールでのみ登録でき、メール確認済みとして参加する。 */
  invitationToken: tokenSchema.optional(),
});
export type SignupInput = z.input<typeof signupInputSchema>;

export const verifyEmailInputSchema = z.object({ token: tokenSchema });
export type VerifyEmailInput = z.input<typeof verifyEmailInputSchema>;

export const loginInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginInput = z.input<typeof loginInputSchema>;

export const passwordResetRequestInputSchema = z.object({ email: emailSchema });
export type PasswordResetRequestInput = z.input<typeof passwordResetRequestInputSchema>;

export const passwordResetConfirmInputSchema = z.object({
  token: tokenSchema,
  password: passwordSchema,
});
export type PasswordResetConfirmInput = z.input<typeof passwordResetConfirmInputSchema>;

export const updateProfileInputSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    avatarColor: colorSchema.optional(),
    /** null で画像を外し、イニシャルと色の表示に戻す */
    avatarImage: avatarImageSchema.nullable().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "変更する項目を指定してください",
  });
export type UpdateProfileInput = z.input<typeof updateProfileInputSchema>;

export const changePasswordInputSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.input<typeof changePasswordInputSchema>;
