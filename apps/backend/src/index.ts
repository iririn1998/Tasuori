import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { connectDatabase } from "./db/client.ts";
import { deleteExpiredInvitations } from "./invitations/cleanup.ts";
import { createRateLimiter, HOUR, RATE_LIMITS } from "./rateLimit.ts";
import { createClerkUserDirectory } from "./users/directory.ts";

const config = readConfig(process.env);
const database = connectDatabase(config.databaseUrl);
const app = createApp({
  appOrigin: config.appOrigin,
  db: database.db,
  users: createClerkUserDirectory({ secretKey: config.clerk.secretKey }),
  invitationEmailKey: config.invitationEmailKey,
  rateLimiters: {
    workspaceCreation: createRateLimiter(RATE_LIMITS.workspaceCreation),
    invitation: createRateLimiter(RATE_LIMITS.invitation),
  },
  clerk: config.clerk,
});

const cleanUpInvitations = () => {
  deleteExpiredInvitations(database.db).catch((error: unknown) => {
    console.error("期限切れの招待を消せませんでした", error);
  });
};
cleanUpInvitations();
const cleanupTimer = setInterval(cleanUpInvitations, HOUR);

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`API server listening on http://localhost:${info.port}`);
});

const shutdown = () => {
  clearInterval(cleanupTimer);
  server.close(() => {
    void database.close().then(() => process.exit(0));
  });
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
