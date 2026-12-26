import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { connectDatabase } from "./db/client.ts";
import { createClerkUserDirectory } from "./users/directory.ts";

const config = readConfig(process.env);
const database = connectDatabase(config.databaseUrl);
const app = createApp({
  appOrigin: config.appOrigin,
  db: database.db,
  users: createClerkUserDirectory({ secretKey: config.clerk.secretKey }),
  clerk: config.clerk,
});

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`API server listening on http://localhost:${info.port}`);
});

const shutdown = () => {
  server.close(() => {
    void database.close().then(() => process.exit(0));
  });
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
