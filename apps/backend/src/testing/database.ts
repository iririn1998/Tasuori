import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll } from "vitest";
import { connectDatabase } from "../db/client.ts";

const serverUrl =
  process.env.TEST_DATABASE_URL ?? "postgres://tasuori:tasuori@localhost:5432/postgres";
const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));
const TEMPLATE_PREFIX = "tasuori_test_template_";
const TEMPLATE_LOCK_KEY = 20261226;

const databaseUrl = (name: string) => {
  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  return url.toString();
};

const withServer = async <T>(run: (server: postgres.Sql) => Promise<T>) => {
  const server = postgres(serverUrl, { max: 1, onnotice: () => {} });
  try {
    return await run(server);
  } finally {
    await server.end();
  }
};

// マイグレーションが変わったら別のテンプレートになるよう、内容から名前を作る
const templateName = async () => {
  const entries = await readdir(migrationsFolder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted();
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(await readFile(file));
  }
  return `${TEMPLATE_PREFIX}${hash.digest("hex").slice(0, 12)}`;
};

// テストの開始前に一度だけ、マイグレーション済みのテンプレートを用意する。Stryker の各プロセスからも呼ばれるので、ロックを取って順に行う
export const prepareTemplateDatabase = async () => {
  const name = await templateName();
  await withServer(async (server) => {
    await server`select pg_advisory_lock(${TEMPLATE_LOCK_KEY})`;
    try {
      const [existing] = await server`select 1 from pg_database where datname = ${name}`;
      if (existing) {
        return;
      }
      const stale = await server<{ datname: string }[]>`
        select datname from pg_database where starts_with(datname, ${TEMPLATE_PREFIX})
      `;
      for (const { datname } of stale) {
        await server`drop database ${server(datname)} with (force)`;
      }
      await server`create database ${server(name)}`;
      const template = connectDatabase(databaseUrl(name));
      try {
        await migrate(template.db, { migrationsFolder });
      } catch (error) {
        await template.close();
        await server`drop database ${server(name)}`;
        throw error;
      }
      await template.close();
    } finally {
      await server`select pg_advisory_unlock(${TEMPLATE_LOCK_KEY})`;
    }
  });
};

// テストファイルごとに、テンプレートから複製したデータベースを使い、終わったら消す。テストごとに中身を空にする。
// 名前にプロセス ID を入れ、テストを同時にいくつ走らせても（Stryker や、別のターミナルからでも）重ならないようにする
export const useTestDatabase = () => {
  const name = `tasuori_test_${process.pid}_${process.env.VITEST_POOL_ID ?? "0"}`;
  const { db, close } = connectDatabase(databaseUrl(name));

  beforeAll(async () => {
    const template = await templateName();
    await withServer(async (server) => {
      await server`drop database if exists ${server(name)} with (force)`;
      await server`create database ${server(name)} template ${server(template)}`;
    });
  });

  afterEach(async () => {
    const tables = await db.execute<{ tablename: string }>(
      sql`select tablename from pg_tables where schemaname = 'public'`,
    );
    await db.execute(
      sql`truncate ${sql.join(
        tables.map(({ tablename }) => sql.identifier(tablename)),
        sql`, `,
      )}`,
    );
  });

  afterAll(async () => {
    await close();
    await withServer(async (server) => {
      await server`drop database if exists ${server(name)} with (force)`;
    });
  });

  return db;
};
