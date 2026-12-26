import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";

const config = readConfig(process.env);
const app = createApp({ appOrigin: config.appOrigin, clerk: config.clerk });

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`API server listening on http://localhost:${info.port}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
