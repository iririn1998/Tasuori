import { clerkMiddleware, getAuth } from "@clerk/hono";
import { Hono } from "hono";

const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:5173";

// HTTP API のルート。チーム・招待は /api 配下に追加していく（仕様書 09）。
export const app = new Hono()
  .basePath("/api")
  .get("/health", (c) => c.json({ status: "ok" }))
  .use(clerkMiddleware({ authorizedParties: [appOrigin] }))
  .get("/me", (c) => {
    const { userId } = getAuth(c);
    return userId ? c.json({ userId }) : c.json({ error: "Unauthorized" }, 401);
  });
