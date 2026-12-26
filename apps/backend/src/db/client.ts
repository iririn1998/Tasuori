import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export type Database = PostgresJsDatabase;

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export const connectDatabase = (url: string) => {
  const client = postgres(url);
  return { db: drizzle({ client }), close: () => client.end() };
};
