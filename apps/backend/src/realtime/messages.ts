import * as v from "valibot";
import { uuidSchema } from "../validation.ts";

export type ChangeTarget = "tasks" | "members" | "workspaces" | "invitations";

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

// 画面は URL の ID をそのまま送るので、ID の形でなくても切らず、開いていないものとして扱う
const viewedIdSchema = v.nullable(
  v.pipe(
    v.string(),
    v.transform((id) => (v.is(uuidSchema, id) ? id : null)),
  ),
);

const viewingSchema = v.pipe(
  v.object({
    type: v.literal("viewing"),
    workspaceId: viewedIdSchema,
    taskId: viewedIdSchema,
  }),
  v.transform(({ type, workspaceId, taskId }) => ({
    type,
    viewing: workspaceId === null ? undefined : { workspaceId, taskId },
  })),
);

const clientMessageSchemas = new Map<string, typeof authSchema | typeof viewingSchema>([
  ["auth", authSchema],
  ["viewing", viewingSchema],
]);

// 知らない種類は、形の違いと区別する。画面と版がずれている間に切ると、つなぎ直しを繰り返させてしまう
export const readClientMessage = (data: unknown) => {
  const message = v.safeParse(messageSchema, data);
  if (!message.success) {
    return "INVALID";
  }
  const schema = clientMessageSchemas.get(message.output.type);
  if (!schema) {
    return "UNKNOWN";
  }
  const known = v.safeParse(schema, message.output);
  return known.success ? known.output : "INVALID";
};
