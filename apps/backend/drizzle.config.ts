import { defineConfig } from "drizzle-kit";

// drizzle-kit は実行したディレクトリの .env を読み込む
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
