import { sql } from "drizzle-orm";
import {
  date,
  foreignKey,
  index,
  integer,
  numeric,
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

export const TASK_STATUSES = ["backlog", "todo", "in_progress", "done", "canceled"] as const;

export const TASK_PRIORITIES = ["urgent", "high", "medium", "low", "none"] as const;

// 番号の接頭辞は振ったときのものを残し、チームの接頭辞を変えても振った ID は変えない（仕様書 08）
export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    numberPrefix: text("number_prefix").notNull(),
    title: text("title").notNull(),
    status: text("status", { enum: TASK_STATUSES }).notNull(),
    priority: text("priority", { enum: TASK_PRIORITIES }).notNull(),
    assigneeId: text("assignee_id"),
    dueDate: date("due_date"),
    estimate: numeric("estimate", { mode: "number" }),
    parentTaskId: uuid("parent_task_id"),
    sortKey: text("sort_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),
    savedAt: timestampColumn("saved_at").$onUpdate(() => sql`now()`),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    unique().on(table.workspaceId, table.number),
    foreignKey({ columns: [table.parentTaskId], foreignColumns: [table.id] }),
    index().on(table.parentTaskId),
  ],
);
