import { defineConfig } from "drizzle-kit";

// `pnpm db:generate` で src/db/schema.ts の変更からマイグレーションを作る
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://tasuori:tasuori@localhost:5432/tasuori",
  },
});
