import { getAuth } from "@clerk/hono";
import { defineMiddleware } from "hono/handler";

export type UserEnv = { Variables: { userId: string } };

export const requireUser = defineMiddleware<UserEnv>(async (c, next) => {
  const { userId } = getAuth(c);
  if (!userId) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("userId", userId);
  await next();
});
