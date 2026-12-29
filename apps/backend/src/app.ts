import { clerkMiddleware } from "@clerk/hono";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { requireUser } from "./auth/requireUser.ts";
import type { Database } from "./db/client.ts";
import { invitationRoutes } from "./invitations/routes.ts";
import type { RateLimiter } from "./rateLimit.ts";
import type { Hub } from "./realtime/hub.ts";
import { createNotifier } from "./realtime/notifier.ts";
import { createPresence } from "./realtime/presence.ts";
import { realtimeRoutes } from "./realtime/routes.ts";
import type { UserDirectory } from "./users/directory.ts";
import { isMember } from "./workspaces/requireMembership.ts";
import { workspaceRoutes } from "./workspaces/routes.ts";

export type AppDependencies = {
  appOrigin: string;
  db: Database;
  hub: Hub;
  users: UserDirectory;
  invitationEmailKey: Buffer;
  rateLimiters: { workspaceCreation: RateLimiter; invitation: RateLimiter };
  clerk: { secretKey: string; publishableKey: string; jwtKey?: string };
};

export const createApp = ({ appOrigin, clerk, hub, ...dependencies }: AppDependencies) => {
  const { db } = dependencies;
  const presence = createPresence({
    isMember: (workspaceId, userId) => isMember(db, workspaceId, userId),
  });
  const notifier = createNotifier({ db, hub, presence });

  return (
    new Hono()
      .basePath("/api")
      .get("/health", (c) => c.json({ status: "ok" }))
      // ブラウザーは WebSocket に認証ヘッダーを付けられないため、ログインはつないだ後に確かめる
      .route("/realtime", realtimeRoutes({ appOrigin, clerk, hub, presence }))
      .use(clerkMiddleware({ ...clerk, authorizedParties: [appOrigin] }))
      .use(requireUser)
      .get("/me", (c) => c.json({ userId: c.var.userId }))
      .route("/workspaces", workspaceRoutes({ ...dependencies, notifier }))
      .route("/invitations", invitationRoutes({ ...dependencies, notifier }))
      .notFound((c) => c.json({ error: "Not Found" }, 404))
      .onError((error, c) => {
        // 壊れた JSON など、Hono が入力を読めなかったとき。入力の内容は返さない
        if (error instanceof HTTPException) {
          return c.json(
            { error: error.status === 400 ? "Bad Request" : error.message },
            error.status,
          );
        }
        console.error(error);
        return c.json({ error: "Internal Server Error" }, 500);
      })
  );
};
