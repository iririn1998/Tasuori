import { sValidator } from "@hono/standard-validator";
import { asc, count, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { UserEnv } from "../auth/requireUser.ts";
import type { Database } from "../db/client.ts";
import { lockUser } from "../db/locks.ts";
import { workspaceMembers, workspaces } from "../db/schema.ts";
import { rejectInvalidInput } from "../validation.ts";
import { MAX_WORKSPACES_PER_USER, workspaceInputSchema } from "./schema.ts";

const workspaceColumns = {
  id: workspaces.id,
  name: workspaces.name,
  idPrefix: workspaces.idPrefix,
};

export const workspaceRoutes = (db: Database) =>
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
    .post("/", sValidator("json", workspaceInputSchema, rejectInvalidInput), async (c) => {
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
      return c.json(workspace, 201);
    });
