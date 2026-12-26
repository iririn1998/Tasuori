import { clerkMiddleware, getAuth } from "@clerk/hono";
import { Hono } from "hono";
import type { Database } from "./db/client.ts";

export type AppDependencies = {
  appOrigin: string;
  db: Database;
  clerk: { secretKey: string; publishableKey: string; jwtKey?: string };
};

// HTTP API のルート。チーム・招待は /api 配下に追加していく（仕様書 09）。
export const createApp = ({ appOrigin, clerk }: AppDependencies) =>
  new Hono()
    .basePath("/api")
    .get("/health", (c) => c.json({ status: "ok" }))
    .use(clerkMiddleware({ ...clerk, authorizedParties: [appOrigin] }))
    .get("/me", (c) => {
      const { userId } = getAuth(c);
      return userId ? c.json({ userId }) : c.json({ error: "Unauthorized" }, 401);
    });
