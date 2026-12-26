import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { UserEnv } from "../auth/requireUser.ts";
import { workspaceMembers, workspaces } from "../db/schema.ts";
import { useTestDatabase } from "../testing/database.ts";
import { requireMembership } from "./requireMembership.ts";

const db = useTestDatabase();

const app = new Hono<UserEnv>()
  .use(async (c, next) => {
    c.set("userId", c.req.header("X-User-Id") ?? "");
    await next();
  })
  .use("/:workspaceId/*", requireMembership(db))
  .get("/:workspaceId", (c) => c.json({ workspaceId: c.req.param("workspaceId") }))
  .get("/:workspaceId/members", (c) => c.json({ workspaceId: c.req.param("workspaceId") }));

const request = (path: string, userId: string) =>
  app.request(path, { headers: { "X-User-Id": userId } });

const createWorkspace = async (memberId: string) => {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: "開発チーム", idPrefix: "TSK" })
    .returning();
  await db.insert(workspaceMembers).values({ workspaceId: workspace.id, userId: memberId });
  return workspace.id;
};

describe("requireMembership", () => {
  it("所属しているチームなら、先へ進む", async () => {
    const workspaceId = await createWorkspace("user_member");

    const res = await request(`/${workspaceId}/members`, "user_member");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ workspaceId });
  });

  it("チームそのものの URL にも効く", async () => {
    const workspaceId = await createWorkspace("user_member");

    expect((await request(`/${workspaceId}`, "user_member")).status).toBe(200);
    expect((await request(`/${workspaceId}`, "user_other")).status).toBe(404);
  });

  it("所属していないチームなら、404 を返す", async () => {
    const workspaceId = await createWorkspace("user_member");

    const res = await request(`/${workspaceId}/members`, "user_other");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
  });

  it("存在しないチームなら、所属していないときと同じ 404 を返す", async () => {
    const res = await request("/0190a6b2-7c3d-7e4f-8a5b-6c7d8e9f0a1b/members", "user_member");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
  });

  it("チーム ID が UUID でなければ、DB に問い合わせずに 404 を返す", async () => {
    const res = await request("/not-a-uuid/members", "user_member");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not Found" });
  });
});
