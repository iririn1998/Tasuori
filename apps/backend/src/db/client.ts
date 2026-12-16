import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";
import type { Db } from "./types.ts";

export const createDatabase = (databaseUrl: string): { db: Db; close: () => Promise<void> } => {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  const db = drizzle({ client: pool, schema });
  return { db, close: () => pool.end() };
};
