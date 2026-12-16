import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate as migrateNodePg } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import pg from "pg";
import { createApp } from "../app.ts";
import type { AppDeps, SyncGateway } from "../context.ts";
import { createDatabase } from "../db/client.ts";
import { migrationsFolder } from "../db/migrate.ts";
import * as schema from "../db/schema.ts";
import type { Db } from "../db/types.ts";
import { BackgroundTasks } from "../lib/background.ts";
import type { Clock } from "../lib/clock.ts";
import { RateLimiter } from "../lib/rate-limit.ts";
import type { MailMessage, Mailer } from "../mail/mailer.ts";

// テスト用の部品。DB は PGlite（WASM の PostgreSQL）を使い、マイグレーションを適用してから使う。
// PGlite は接続が 1 本でトランザクションが並行しないため、ロックの競合は実際の PostgreSQL で確かめる
// （TEST_DATABASE_URL を設定したときだけ動くテストがある）。

export const TEST_ORIGIN = "http://localhost:5173";

export type TestDatabase = { db: Db; close: () => Promise<void> };

export const createTestDatabase = async (): Promise<TestDatabase> => {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder });
  return { db: db as unknown as Db, close: () => client.close() };
};

/** 並行実行を確かめるテスト用の PostgreSQL（`TEST_DATABASE_URL`。データベースの作成権限が必要） */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/**
 * TEST_DATABASE_URL のサーバーに使い捨てのデータベースを作り、マイグレーションを適用する。
 * close で接続を閉じてデータベースを削除する。
 */
export const createPostgresTestDatabase = async (
  adminUrl: string,
): Promise<TestDatabase & { url: string }> => {
  const name = `tasuori_test_${randomBytes(6).toString("hex")}`;
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const database = createDatabase(url.toString());
  try {
    await migrateNodePg(database.db as NodePgDatabase<typeof schema>, { migrationsFolder });
  } catch (error) {
    await database.close();
    await admin.query(`DROP DATABASE ${name}`);
    await admin.end();
    throw error;
  }
  return {
    db: database.db,
    url: url.toString(),
    close: async () => {
      await database.close();
      await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.end();
    },
  };
};

/** 送信したメールを記録する。failNext で次の送信を失敗させる。 */
export class MemoryMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  failNext = false;

  send = async (message: MailMessage): Promise<void> => {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("mail delivery failed (test)");
    }
    this.sent.push(message);
  };

  /** 宛先に届いた最後のメールから、URL に含まれるトークンを取り出す */
  lastToken(to: string): string {
    const message = this.sent.findLast((mail) => mail.to === to);
    const match = message?.text.match(/(?:token=|\/invitations\/)([A-Za-z0-9_-]+)/);
    if (!match) throw new Error(`no token mail for ${to}`);
    return match[1]!;
  }
}

/** 時刻を手で進められる時計。予約した処理は、時刻を進めて予約の時刻に達したときに呼ぶ。 */
export class TestClock implements Clock {
  private current: number;
  private readonly timers = new Set<{ at: number; callback: () => void }>();

  constructor(start = Date.now()) {
    this.current = start;
  }

  now = (): Date => new Date(this.current);

  schedule = (at: Date, callback: () => void): (() => void) => {
    const timer = { at: at.getTime(), callback };
    this.timers.add(timer);
    if (timer.at <= this.current) setTimeout(() => this.fireDue(), 0);
    return () => this.timers.delete(timer);
  };

  advance(ms: number): void {
    this.current += ms;
    this.fireDue();
  }

  private fireDue(): void {
    const due = [...this.timers]
      .filter((timer) => timer.at <= this.current)
      .sort((a, b) => a.at - b.at);
    for (const timer of due) {
      this.timers.delete(timer);
      timer.callback();
    }
  }
}

/** 同期サーバーへの通知を記録するだけの SyncGateway */
export class RecordingSyncGateway implements SyncGateway {
  readonly calls: Array<{ type: string; args: unknown[] }> = [];

  revokeSessions = (sessionIds: string[]) => {
    this.calls.push({ type: "revokeSessions", args: [sessionIds] });
  };

  memberAdded = (workspaceId: string, userId: string) => {
    this.calls.push({ type: "memberAdded", args: [workspaceId, userId] });
  };

  memberRemoved = async (workspaceId: string, userId: string) => {
    this.calls.push({ type: "memberRemoved", args: [workspaceId, userId] });
  };

  workspaceDeleted = async (workspaceId: string) => {
    this.calls.push({ type: "workspaceDeleted", args: [workspaceId] });
  };
}

export type TestResponse<T = any> = { status: number; body: T; headers: Headers };

type Fetcher = (path: string, init: RequestInit) => Response | Promise<Response>;

/** Cookie を保持するブラウザー代わりのクライアント。Origin は画面のオリジンを付ける。 */
export class TestBrowser {
  readonly cookies = new Map<string, string>();
  private readonly fetcher: Fetcher;

  constructor(fetcher: Fetcher) {
    this.fetcher = fetcher;
  }

  get cookieHeader(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  async request<T = any>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<TestResponse<T>> {
    const requestHeaders = new Headers({ Origin: TEST_ORIGIN, ...headers });
    if (body !== undefined && !requestHeaders.has("Content-Type")) {
      requestHeaders.set("Content-Type", "application/json");
    }
    if (this.cookies.size > 0) requestHeaders.set("Cookie", this.cookieHeader);
    const response = await this.fetcher(path, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    for (const setCookie of response.headers.getSetCookie()) {
      const [pair = ""] = setCookie.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index);
      const value = pair.slice(index + 1);
      if (value === "" || /max-age=0/i.test(setCookie)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : null,
      headers: response.headers,
    };
  }

  get = <T = any>(path: string) => this.request<T>("GET", path);
  post = <T = any>(path: string, body?: unknown) => this.request<T>("POST", path, body);
  patch = <T = any>(path: string, body?: unknown) => this.request<T>("PATCH", path, body);
  delete = <T = any>(path: string, body?: unknown) => this.request<T>("DELETE", path, body);
}

export type TestDeps = Omit<AppDeps, "sync" | "mailer" | "clock"> & {
  mailer: MemoryMailer;
  clock: TestClock;
};

export const createTestDeps = async (
  database?: TestDatabase,
): Promise<{ deps: TestDeps; close: () => Promise<void> }> => {
  database ??= await createTestDatabase();
  const clock = new TestClock();
  return {
    deps: {
      db: database.db,
      config: {
        appUrl: TEST_ORIGIN,
        allowedOrigins: [TEST_ORIGIN],
        cookieSecure: true,
        trustProxy: false,
      },
      mailer: new MemoryMailer(),
      clock,
      rateLimiter: new RateLimiter(clock),
      background: new BackgroundTasks(),
    },
    close: database.close,
  };
};

/** HTTP API だけを app.request() で試すための環境 */
export const createApiTestContext = async (database?: TestDatabase) => {
  const { deps, close } = await createTestDeps(database);
  const sync = new RecordingSyncGateway();
  const app = createApp({ ...deps, sync });
  const fetcher: Fetcher = (path, init) => app.request(path, init);
  return {
    ...deps,
    app,
    sync,
    close,
    browser: () => new TestBrowser(fetcher),
  };
};

export type ApiTestContext = Awaited<ReturnType<typeof createApiTestContext>>;

let emailCounter = 0;
export const uniqueEmail = (label = "user") => `${label}-${++emailCounter}@example.com`;

/** 登録してメール確認まで済ませた利用者（ログイン済みのブラウザー） */
export const signUpVerified = async (
  context: { browser: () => TestBrowser; mailer: MemoryMailer; background: BackgroundTasks },
  options: { email?: string; displayName?: string; password?: string } = {},
) => {
  const email = options.email ?? uniqueEmail();
  const password = options.password ?? "password123";
  const browser = context.browser();
  const signup = await browser.post("/api/auth/signup", {
    email,
    password,
    displayName: options.displayName ?? email.split("@")[0],
  });
  if (signup.status !== 201) throw new Error(`signup failed: ${JSON.stringify(signup.body)}`);
  await context.background.drain();
  const verified = await browser.post("/api/auth/verify-email", {
    token: context.mailer.lastToken(email),
  });
  if (verified.status !== 204) throw new Error(`verify failed: ${JSON.stringify(verified.body)}`);
  return { browser, email, password, userId: signup.body.user.id as string };
};

export const createWorkspace = async (
  browser: TestBrowser,
  name = "制作チーム",
  prefix = "TSK",
) => {
  const response = await browser.post("/api/workspaces", { name, prefix });
  if (response.status !== 201)
    throw new Error(`create workspace failed: ${JSON.stringify(response.body)}`);
  return response.body.workspace as { id: string; name: string; prefix: string };
};
