import * as v from "valibot";

const changedMessageSchema = v.object({
  type: v.literal("changed"),
  workspaceId: v.string(),
  target: v.picklist(["tasks", "members", "workspaces", "invitations"]),
});

const presenceMessageSchema = v.object({
  type: v.literal("presence"),
  workspaceId: v.string(),
  viewers: v.array(v.object({ userId: v.string(), taskId: v.nullable(v.string()) })),
});

// サーバーから届くメッセージ
export const realtimeMessageSchema = v.pipe(
  v.string(),
  v.parseJson(),
  v.variant("type", [
    v.object({ type: v.literal("ready") }),
    v.object({ type: v.literal("ping") }),
    changedMessageSchema,
    presenceMessageSchema,
  ]),
);

export type RealtimeMessage = v.InferOutput<typeof realtimeMessageSchema>;

export type ChangedMessage = v.InferOutput<typeof changedMessageSchema>;

export type PresenceMessage = v.InferOutput<typeof presenceMessageSchema>;
