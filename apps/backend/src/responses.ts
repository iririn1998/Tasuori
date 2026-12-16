import type {
  InvitationResponse,
  MemberResponse,
  UserResponse,
  WorkspaceResponse,
} from "@tasuori/shared";
import type { UserRow } from "./context.ts";
import type { workspaces } from "./db/schema.ts";

// DB の行から API の応答への変換

export const toUserResponse = (user: UserRow): UserResponse => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  emailVerified: user.emailVerifiedAt !== null,
  avatarColor: user.avatarColor,
  avatarImage: user.avatarImage,
});

export const toWorkspaceResponse = (
  workspace: typeof workspaces.$inferSelect,
): WorkspaceResponse => ({
  id: workspace.id,
  name: workspace.name,
  prefix: workspace.prefix,
  createdAt: workspace.createdAt.toISOString(),
  updatedAt: workspace.updatedAt.toISOString(),
});

export const toMemberResponse = (row: {
  userId: string;
  email: string;
  displayName: string;
  avatarColor: string;
  avatarImage: string | null;
  joinedAt: Date;
}): MemberResponse => ({ ...row, joinedAt: row.joinedAt.toISOString() });

export const toInvitationResponse = (row: {
  id: string;
  email: string;
  invitedById: string | null;
  invitedByName: string | null;
  expiresAt: Date;
  createdAt: Date;
}): InvitationResponse => ({
  id: row.id,
  email: row.email,
  invitedBy:
    row.invitedById !== null && row.invitedByName !== null
      ? { userId: row.invitedById, displayName: row.invitedByName }
      : null,
  expiresAt: row.expiresAt.toISOString(),
  createdAt: row.createdAt.toISOString(),
});
