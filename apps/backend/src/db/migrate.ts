import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { createDatabase } from "./client.ts";
import type * as schema from "./schema.ts";

/** drizzle/ にあるマイグレーションを順に適用する（`pnpm db:migrate`） */
export const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));

const main = async () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");
  const { db, close } = createDatabase(databaseUrl);
  try {
    await migrate(db as NodePgDatabase<typeof schema>, { migrationsFolder });
    console.log("Migrations applied");
  } finally {
    await close();
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
