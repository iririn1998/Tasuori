import { clerkMiddleware } from "@clerk/hono";
import { Hono } from "hono";
import { requireUser } from "./auth/requireUser.ts";
import type { Database } from "./db/client.ts";
import { workspaceRoutes } from "./workspaces/routes.ts";

export type AppDependencies = {
  appOrigin: string;
  db: Database;
  clerk: { secretKey: string; publishableKey: string; jwtKey?: string };
};

// HTTP API のルート。チーム・招待は /api 配下に追加していく（仕様書 09）。
export const createApp = ({ appOrigin, db, clerk }: AppDependencies) =>
  new Hono()
    .basePath("/api")
    .get("/health", (c) => c.json({ status: "ok" }))
    .use(clerkMiddleware({ ...clerk, authorizedParties: [appOrigin] }))
    .use(requireUser)
    .get("/me", (c) => c.json({ userId: c.var.userId }))
    .route("/workspaces", workspaceRoutes(db));
