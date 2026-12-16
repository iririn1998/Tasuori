import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { loadSession } from "./auth/middleware.ts";
import { createAuthRoutes } from "./auth/routes.ts";
import type { AppDeps, AppEnv } from "./context.ts";
import { ApiError, handleError, handleNotFound } from "./lib/errors.ts";
import { createWorkspaceRoutes } from "./workspaces/routes.ts";

/** 本文の上限（アバター画像の data URL が収まる大きさ） */
const MAX_BODY_BYTES = 256 * 1024;

/**
 * HTTP API。認証は /api/auth、チーム・招待は /api 配下（仕様書 09 サーバーの処理とAPI）。
 * タスクの編集は WebSocket の同期サーバー（src/sync）で扱う。
 */
export const createApp = (deps: AppDeps) => {
  const app = new Hono<AppEnv>().basePath("/api");
  app.onError(handleError);
  app.notFound(handleNotFound);

  app.use(secureHeaders());
  app.use(async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use(
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: () => {
        throw new ApiError(413, "PAYLOAD_TOO_LARGE", "送信内容が大きすぎます");
      },
    }),
  );
  // 更新操作の CSRF 対策：Origin（または Sec-Fetch-Site）が画面のオリジンと一致しない要求を拒否する。
  // JSON の本文は jsonBody() で Content-Type を確認するため、別オリジンからは CORS の事前確認なしに送れない。
  app.use(csrf({ origin: [...deps.config.allowedOrigins] }));
  app.use(loadSession(deps));

  app.get("/health", (c) => c.json({ status: "ok" }));
  app.route("/auth", createAuthRoutes(deps));
  app.route("/", createWorkspaceRoutes(deps));
  return app;
};

export type App = ReturnType<typeof createApp>;
