// HTTP API の応答の型（仕様書 09 サーバーの処理とAPI）

export const API_ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNSUPPORTED_MEDIA_TYPE",
  "PAYLOAD_TOO_LARGE",
  "UNAUTHENTICATED",
  "EMAIL_NOT_VERIFIED",
  "FORBIDDEN",
  "NOT_FOUND",
  "RATE_LIMITED",
  "INVALID_CREDENTIALS",
  "EMAIL_TAKEN",
  "EMAIL_ALREADY_VERIFIED",
  "INVALID_TOKEN",
  "WORKSPACE_NAME_MISMATCH",
  "LAST_MEMBER",
  "ALREADY_MEMBER",
  "ALREADY_INVITED",
  "SEAT_LIMIT_REACHED",
  "INVITATION_INVALID",
  "INVITATION_EMAIL_MISMATCH",
  "MAIL_DELIVERY_FAILED",
  "INTERNAL_ERROR",
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorResponse = {
  error: {
    code: ApiErrorCode;
    message: string;
    /** VALIDATION_FAILED のときの項目ごとの理由 */
    issues?: Array<{ path: string; message: string }>;
  };
};

export type UserResponse = {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  avatarColor: string;
  /** data URL。未設定ならイニシャルと色で表示する。 */
  avatarImage: string | null;
};

export type WorkspaceResponse = {
  id: string;
  name: string;
  /** タスク ID の接頭辞 */
  prefix: string;
  createdAt: string;
  updatedAt: string;
};

export type MemberResponse = {
  userId: string;
  email: string;
  displayName: string;
  avatarColor: string;
  avatarImage: string | null;
  joinedAt: string;
};

export type InvitationResponse = {
  id: string;
  email: string;
  invitedBy: { userId: string; displayName: string } | null;
  expiresAt: string;
  createdAt: string;
};

export type SeatUsage = {
  limit: number;
  members: number;
  pendingInvitations: number;
  available: number;
};

/** POST /api/auth/signup, POST /api/auth/login, GET /api/auth/me, PATCH /api/auth/profile */
export type AuthUserResponse = {
  user: UserResponse;
};

/** POST /api/auth/signup（招待から登録した場合は参加したチームも返す） */
export type SignupResponse = AuthUserResponse & {
  workspace: WorkspaceResponse | null;
};

/** GET /api/workspaces */
export type WorkspaceListResponse = {
  workspaces: WorkspaceResponse[];
};

/** POST /api/workspaces, PATCH /api/workspaces/:workspaceId */
export type WorkspaceDetailResponse = {
  workspace: WorkspaceResponse;
};

/** GET /api/workspaces/:workspaceId/members */
export type WorkspaceMembersResponse = {
  members: MemberResponse[];
  invitations: InvitationResponse[];
  seats: SeatUsage;
};

/** POST /api/workspaces/:workspaceId/invitations */
export type CreateInvitationResponse = {
  invitation: InvitationResponse;
};

/** GET /api/invitations/:token */
export type InvitationPreviewResponse = {
  workspace: { id: string; name: string };
  email: string;
  invitedByName: string | null;
  expiresAt: string;
  /** 宛先のメールで登録済みか。登録済みならログイン、未登録なら宛先を固定した登録画面へ進む。 */
  hasAccount: boolean;
};

/** POST /api/invitations/:token/accept */
export type AcceptInvitationResponse = {
  workspace: WorkspaceResponse;
};
