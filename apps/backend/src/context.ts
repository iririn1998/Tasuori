import type { Config } from "./config.ts";
import type { Db } from "./db/types.ts";
import type { users } from "./db/schema.ts";
import type { BackgroundTasks } from "./lib/background.ts";
import type { Clock } from "./lib/clock.ts";
import type { RateLimiter } from "./lib/rate-limit.ts";
import type { Mailer } from "./mail/mailer.ts";

export type UserRow = typeof users.$inferSelect;

export type AuthState = {
  user: UserRow;
  session: { id: string; expiresAt: Date };
};

/** HTTP API から同期サーバーへ伝える出来事（権限失効などを接続中の端末へ反映する） */
export type SyncGateway = {
  /** ログアウト・再設定などで失効したセッションの同期接続を切る */
  revokeSessions: (sessionIds: string[]) => void;
  /** 所属が加わった（担当者の検証に使う所属一覧を更新する） */
  memberAdded: (workspaceId: string, userId: string) => void;
  /** 脱退・除名が確定した。対象の接続を切り、担当していたタスクを未割当に戻す。 */
  memberRemoved: (workspaceId: string, userId: string) => Promise<void>;
  /** チームを削除した。そのチームの接続をすべて切る。 */
  workspaceDeleted: (workspaceId: string) => Promise<void>;
};

export type AppDeps = {
  db: Db;
  config: Pick<Config, "appUrl" | "allowedOrigins" | "cookieSecure" | "trustProxy">;
  mailer: Mailer;
  clock: Clock;
  rateLimiter: RateLimiter;
  background: BackgroundTasks;
  sync: SyncGateway;
};

export type AppEnv = {
  Variables: {
    auth: AuthState | null;
  };
};
