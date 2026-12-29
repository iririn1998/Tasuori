import { and, eq } from "drizzle-orm";
import { defineMiddleware } from "hono/handler";
import * as v from "valibot";
import type { Database } from "../db/client.ts";
import { workspaceMembers } from "../db/schema.ts";
import { uuidSchema } from "../validation.ts";

export type MemberEnv = { Variables: { userId: string; workspaceId: string } };

export const isMember = async (db: Database, workspaceId: string, userId: string) => {
  const rows = await db
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)));
  return rows.length > 0;
};

// 所属していないチームは、存在しないチームと同じ 404 にして、チームがあるかどうかも明かさない
export const requireMembership = (db: Database) =>
  defineMiddleware<MemberEnv>(async (c, next) => {
    const workspaceId = c.req.param("workspaceId");
    if (!v.is(uuidSchema, workspaceId) || !(await isMember(db, workspaceId, c.var.userId))) {
      return c.json({ error: "Not Found" }, 404);
    }
    c.set("workspaceId", workspaceId);
    await next();
  });
