import * as v from "valibot";

export type ChangeTarget = "tasks" | "members" | "workspaces";

export type Viewing = { workspaceId: string; taskId: string | null };

export type ServerMessage =
  | { type: "ready" }
  | { type: "ping" }
  | { type: "changed"; workspaceId: string; target: ChangeTarget }
  | {
      type: "presence";
      workspaceId: string;
      viewers: { userId: string; taskId: string | null }[];
    };

const messageSchema = v.pipe(v.string(), v.parseJson(), v.looseObject({ type: v.string() }));

const authSchema = v.object({
  type: v.literal("auth"),
  token: v.pipe(v.string(), v.nonEmpty()),
});

// 知らない種類は、形の違いと区別する。画面と版がずれている間に切ると、つなぎ直しを繰り返させてしまう
export const readClientMessage = (data: unknown) => {
  const message = v.safeParse(messageSchema, data);
  if (!message.success) {
    return "INVALID";
  }
  if (message.output.type !== "auth") {
    return "UNKNOWN";
  }
  const auth = v.safeParse(authSchema, message.output);
  return auth.success ? auth.output : "INVALID";
};
