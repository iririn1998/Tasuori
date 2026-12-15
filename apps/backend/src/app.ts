import { Hono } from "hono";

// HTTP API のルート。認証は /api/auth、チーム・招待は /api 配下に追加していく（仕様書 09）。
export const app = new Hono().basePath("/api").get("/health", (c) => c.json({ status: "ok" }));
