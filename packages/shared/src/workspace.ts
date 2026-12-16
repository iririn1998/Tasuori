import { z } from "zod";
import { emailSchema } from "./account.ts";

// チームと招待の入力ルール（仕様書 05 チームへの招待 / メンバーとチームの管理）
// 画面上の「チーム」は API とデータベースでは workspace と呼ぶ。

/** 定員は所属人数と有効な招待の合計で 10 人 */
export const WORKSPACE_SEAT_LIMIT = 10;
export const WORKSPACE_NAME_MAX_LENGTH = 50;

/** タスク ID の接頭辞（英大文字 2〜5 字） */
export const workspacePrefixSchema = z
  .string()
  .regex(/^[A-Z]{2,5}$/, { message: "接頭辞は英大文字 2〜5 字で指定してください" });

export const workspaceNameSchema = z
  .string()
  .trim()
  .min(1, { message: "チーム名を入力してください" })
  .max(WORKSPACE_NAME_MAX_LENGTH);

export const createWorkspaceInputSchema = z.object({
  name: workspaceNameSchema,
  prefix: workspacePrefixSchema,
});
export type CreateWorkspaceInput = z.input<typeof createWorkspaceInputSchema>;

export const updateWorkspaceInputSchema = z
  .object({
    name: workspaceNameSchema.optional(),
    prefix: workspacePrefixSchema.optional(),
  })
  .refine((value) => value.name !== undefined || value.prefix !== undefined, {
    message: "変更する項目を指定してください",
  });
export type UpdateWorkspaceInput = z.input<typeof updateWorkspaceInputSchema>;

/** チーム削除はチーム名の手入力による確認を必須とする */
export const deleteWorkspaceInputSchema = z.object({
  confirmName: z.string(),
});
export type DeleteWorkspaceInput = z.input<typeof deleteWorkspaceInputSchema>;

export const createInvitationInputSchema = z.object({
  email: emailSchema,
});
export type CreateInvitationInput = z.input<typeof createInvitationInputSchema>;
