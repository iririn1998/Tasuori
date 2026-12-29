import * as v from "valibot";

const changedMessageSchema = v.object({
  type: v.literal("changed"),
  workspaceId: v.string(),
  target: v.picklist(["tasks", "members", "workspaces"]),
});

// サーバーから届くメッセージ
export const realtimeMessageSchema = v.pipe(
  v.string(),
  v.parseJson(),
  v.variant("type", [
    v.object({ type: v.literal("ready") }),
    v.object({ type: v.literal("ping") }),
    changedMessageSchema,
  ]),
);

export type RealtimeMessage = v.InferOutput<typeof realtimeMessageSchema>;

export type ChangedMessage = v.InferOutput<typeof changedMessageSchema>;
