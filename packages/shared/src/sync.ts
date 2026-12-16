import { uuidSchema } from "./task.ts";

// 同期サーバー（Hocuspocus / Yjs）とのやり取りの取り決め（仕様書 08 データ保存と共同編集の設計）

/** WebSocket の接続先パス。認証はログイン時の Cookie で行う。 */
export const SYNC_PATH = "/api/sync";

/**
 * 一覧用の文書。タスク属性とチーム共通のタグを保持する。
 * - tasks: Y.Map<taskId, Y.Map>（各タスクは入れ子の Y.Map。tagIds は Y.Map<tagId, true>）
 * - tags: Y.Map<tagId, Y.Map>（id, name, color）
 */
export const mainDocumentName = (workspaceId: string): string => `ws:${workspaceId}:main`;

/** 本文用の文書。詳細本文を Y.XmlFragment で保持する。 */
export const taskDocumentName = (workspaceId: string, taskId: string): string =>
  `ws:${workspaceId}:task:${taskId}`;

export type ParsedDocumentName =
  | { kind: "main"; workspaceId: string }
  | { kind: "task"; workspaceId: string; taskId: string };

export const parseDocumentName = (name: string): ParsedDocumentName | null => {
  const parts = name.split(":");
  if (parts[0] !== "ws" || !uuidSchema.safeParse(parts[1]).success) return null;
  const workspaceId = parts[1]!;
  if (parts.length === 3 && parts[2] === "main") return { kind: "main", workspaceId };
  if (parts.length === 4 && parts[2] === "task" && uuidSchema.safeParse(parts[3]).success) {
    return { kind: "task", workspaceId, taskId: parts[3]! };
  }
  return null;
};

/** 文書内の共有型の名前 */
export const MAIN_DOCUMENT_KEYS = {
  tasks: "tasks",
  tags: "tags",
} as const;

export const TASK_DOCUMENT_KEYS = {
  description: "description",
} as const;

/** タスクの Y.Map 内でタグ ID の集合を持つキー（Y.Map<tagId, true>） */
export const TASK_TAG_IDS_KEY = "tagIds";

/** サーバーが確定し、端末の値では上書きしない項目 */
export const SERVER_OWNED_TASK_FIELDS = ["displayId", "savedAt"] as const;

/**
 * サーバーから端末へ送るステートレスメッセージ（JSON 文字列）。
 *
 * - saved: 文書を DB に保存した。stateVector（Yjs の状態ベクトルを base64 にしたもの）に含まれる変更だけが保存済み。
 *   端末は自分の未確認の変更のうち、この状態ベクトルに含まれるものだけを確認済みにする。
 * - save-failed: 保存に失敗した。サーバーは内容を保持しており、端末は save-request で再試行できる。
 */
export type SyncServerMessage =
  | { type: "saved"; stateVector: string; savedAt: string }
  | { type: "save-failed"; message: string };

/** 端末からサーバーへ送るステートレスメッセージ（JSON 文字列） */
export type SyncClientMessage = { type: "save-request" };

/**
 * サーバーが接続を閉じる理由（Hocuspocus の close / permission-denied の reason）。
 * membership-revoked / workspace-deleted を受け取った端末は、そのチームのデータだけを端末から削除する。
 */
export const SYNC_CLOSE_REASONS = {
  unauthenticated: "unauthenticated",
  forbidden: "forbidden",
  sessionRevoked: "session-revoked",
  membershipRevoked: "membership-revoked",
  workspaceDeleted: "workspace-deleted",
} as const;
export type SyncCloseReason = (typeof SYNC_CLOSE_REASONS)[keyof typeof SYNC_CLOSE_REASONS];
