import { sql } from "drizzle-orm";
import {
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const timestampColumn = (name: string) =>
  timestamp(name, { withTimezone: true }).notNull().defaultNow();

export const workspaces = pgTable("workspaces", {
  id: uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`),
  name: text("name").notNull(),
  idPrefix: text("id_prefix").notNull(),
  taskCounter: integer("task_counter").notNull().default(0),
  createdAt: timestampColumn("created_at"),
  updatedAt: timestampColumn("updated_at").$onUpdate(() => sql`now()`),
});

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    joinedAt: timestampColumn("joined_at"),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId] }), index().on(table.userId)],
);

export const workspaceInvitations = pgTable(
  "workspace_invitations",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`uuidv7()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    emailHmac: text("email_hmac").notNull(),
    emailMasked: text("email_masked").notNull(),
    invitedBy: text("invited_by").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestampColumn("created_at"),
  },
  (table) => [unique().on(table.workspaceId, table.emailHmac), index().on(table.emailHmac)],
);

export const workspaceInvitationDismissals = pgTable(
  "workspace_invitation_dismissals",
  {
    invitationId: uuid("invitation_id").notNull(),
    userId: text("user_id").notNull(),
    createdAt: timestampColumn("created_at"),
  },
  (table) => [
    primaryKey({ columns: [table.invitationId, table.userId] }),
    // 自動で付く名前は PostgreSQL の上限（63 バイト）を超えるため、短い名前を付ける
    foreignKey({
      name: "workspace_invitation_dismissals_invitation_id_fk",
      columns: [table.invitationId],
      foreignColumns: [workspaceInvitations.id],
    }).onDelete("cascade"),
  ],
);
