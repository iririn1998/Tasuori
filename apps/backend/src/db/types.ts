import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema.ts";

/**
 * アプリが使うデータベース。node-postgres（本番・開発）と PGlite（テスト）のどちらでも動くよう、共通の型で扱う。
 * トランザクション（PgTransaction）も PgDatabase を継承しているため、同じ型で受け取れる。
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
