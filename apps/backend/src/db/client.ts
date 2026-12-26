import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export type Database = PostgresJsDatabase;

export const connectDatabase = (url: string) => {
  const client = postgres(url);
  return { db: drizzle({ client }), close: () => client.end() };
};
