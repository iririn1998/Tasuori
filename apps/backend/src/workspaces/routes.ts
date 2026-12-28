import { sValidator } from "@hono/standard-validator";
import { and, asc, count, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { UserEnv } from "../auth/requireUser.ts";
import type { Database } from "../db/client.ts";
import { lockUser, lockWorkspace } from "../db/locks.ts";
import { workspaceMembers, workspaces } from "../db/schema.ts";
import { workspaceInvitationRoutes } from "../invitations/workspaceRoutes.ts";
import { memberRoutes } from "../members/routes.ts";
import type { Notifier } from "../realtime/notifier.ts";
import type { UserDirectory } from "../users/directory.ts";
import { rateLimit, type RateLimiter } from "../rateLimit.ts";
import { taskRoutes } from "../tasks/routes.ts";
import { rejectInvalidInput } from "../validation.ts";
import { memberIdsOf } from "./memberIds.ts";
import { requireMembership } from "./requireMembership.ts";
import { MAX_WORKSPACES_PER_USER } from "./limits.ts";
import { workspaceDeletionSchema, workspaceInputSchema, workspaceUpdateSchema } from "./schema.ts";

const workspaceColumns = {
  id: workspaces.id,
  name: workspaces.name,
  idPrefix: workspaces.idPrefix,
};

type Dependencies = {
  db: Database;
  users: UserDirectory;
  notifier: Notifier;
  invitationEmailKey: Buffer;
  rateLimiters: { workspaceCreation: RateLimiter; invitation: RateLimiter };
};

// URL のチーム ID のチームに所属している人だけが使えるルート
const workspaceScopedRoutes = ({
  db,
  users,
  notifier,
  invitationEmailKey,
  rateLimiters,
}: Dependencies) =>
  new Hono<UserEnv>()
    .use(requireMembership(db))
    .patch("/", sValidator("json", workspaceUpdateSchema, rejectInvalidInput), async (c) => {
      const [workspace] = await db
        .update(workspaces)
        .set(c.req.valid("json"))
        .where(eq(workspaces.id, c.var.workspaceId))
        .returning(workspaceColumns);
      if (!workspace) {
        return c.json({ error: "Not Found" }, 404);
      }
      await notifier.notifyMembers(workspace.id, "workspaces");
      return c.json(workspace);
    })
    // 確かめた名前と違うチームは消さないよう、名前の一致と削除を 1 文で行う。
    // 所属も一緒に消えるので、知らせる相手は、ロックで参加と除名を止めてから読んでおく
    .delete("/", sValidator("json", workspaceDeletionSchema, rejectInvalidInput), async (c) => {
      const { workspaceId, userId } = c.var;
      const result = await db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId);
        const memberIds = await memberIdsOf(tx, workspaceId);
        if (!memberIds.includes(userId)) {
          return "NOT_FOUND";
        }
        const deleted = await tx
          .delete(workspaces)
          .where(and(eq(workspaces.id, workspaceId), eq(workspaces.name, c.req.valid("json").name)))
          .returning({ id: workspaces.id });
        return deleted.length === 0 ? "WORKSPACE_NAME_MISMATCH" : { memberIds };
      });
      if (result === "NOT_FOUND") {
        return c.json({ error: "Not Found" }, 404);
      }
      if (result === "WORKSPACE_NAME_MISMATCH") {
        return c.json({ error: "Conflict", code: result }, 409);
      }
      await notifier.notifyUsers(result.memberIds, workspaceId, "workspaces");
      return c.body(null, 204);
    })
    .route("/members", memberRoutes({ db, users, notifier }))
    .route("/tasks", taskRoutes({ db, notifier }))
    .route(
      "/invitations",
      workspaceInvitationRoutes({
        db,
        users,
        notifier,
        invitationEmailKey,
        rateLimiter: rateLimiters.invitation,
      }),
    );

export const workspaceRoutes = ({ db, ...dependencies }: Dependencies) =>
  new Hono<UserEnv>()
    .get("/", async (c) => {
      const rows = await db
        .select(workspaceColumns)
        .from(workspaceMembers)
        .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
        .where(eq(workspaceMembers.userId, c.var.userId))
        .orderBy(asc(workspaceMembers.joinedAt), asc(workspaces.id));
      return c.json({ workspaces: rows });
    })
    .post(
      "/",
      sValidator("json", workspaceInputSchema, rejectInvalidInput),
      rateLimit(dependencies.rateLimiters.workspaceCreation),
      async (c) => {
        const { userId } = c.var;
        const workspace = await db.transaction(async (tx) => {
          await lockUser(tx, userId);
          const [{ joined }] = await tx
            .select({ joined: count() })
            .from(workspaceMembers)
            .where(eq(workspaceMembers.userId, userId));
          if (joined >= MAX_WORKSPACES_PER_USER) {
            return undefined;
          }
          const [created] = await tx
            .insert(workspaces)
            .values(c.req.valid("json"))
            .returning(workspaceColumns);
          await tx.insert(workspaceMembers).values({ workspaceId: created.id, userId });
          return created;
        });
        if (!workspace) {
          return c.json({ error: "Conflict", code: "WORKSPACE_LIMIT_REACHED" }, 409);
        }
        await dependencies.notifier.notifyUsers([userId], workspace.id, "workspaces");
        return c.json(workspace, 201);
      },
    )
    .route("/:workspaceId", workspaceScopedRoutes({ db, ...dependencies }));
