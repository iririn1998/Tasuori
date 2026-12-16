import { loadConfig } from "./config.ts";
import { createDatabase } from "./db/client.ts";
import { BackgroundTasks } from "./lib/background.ts";
import { systemClock } from "./lib/clock.ts";
import { RateLimiter } from "./lib/rate-limit.ts";
import { createMailer } from "./mail/mailer.ts";
import { createBackendServer } from "./server.ts";

const config = loadConfig();
const database = createDatabase(config.databaseUrl);

const backend = createBackendServer({
  db: database.db,
  config,
  mailer: createMailer(config.mail.from, config.mail.transport),
  clock: systemClock,
  rateLimiter: new RateLimiter(systemClock),
  background: new BackgroundTasks(),
});

const address = await backend.listen(config.port);
console.log(
  `API server listening on http://localhost:${address.port} (sync: ws://localhost:${address.port}/api/sync)`,
);

let shuttingDown = false;
const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    await backend.close();
    await database.close();
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
