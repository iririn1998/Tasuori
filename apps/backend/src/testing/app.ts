import { createApp, type AppDependencies } from "../app.ts";
import type { Database } from "../db/client.ts";
import { createHub } from "../realtime/hub.ts";
import { createSessionToken, TEST_APP_ORIGIN, testClerkKeys } from "./session.ts";
import { createFakeUserDirectory } from "./users.ts";

export const TEST_INVITATION_EMAIL_KEY = Buffer.alloc(32, 7);

// 回数制限を確かめるテスト以外では、制限しない
const unlimited = { attempt: () => true };

export const createTestApp = (db: Database, overrides: Partial<AppDependencies> = {}) =>
  createApp({
    appOrigin: TEST_APP_ORIGIN,
    db,
    hub: createHub(),
    users: createFakeUserDirectory(),
    invitationEmailKey: TEST_INVITATION_EMAIL_KEY,
    rateLimiters: { workspaceCreation: unlimited, invitation: unlimited },
    clerk: testClerkKeys,
    ...overrides,
  });

type TestApp = ReturnType<typeof createTestApp>;

// userId を渡すと、その人がログインしている状態で API を呼ぶ
export const requestAs = async (
  app: TestApp,
  userId: string | undefined,
  path: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
) =>
  app.request(`/api${path}`, {
    method,
    headers: {
      ...(userId && { Authorization: `Bearer ${createSessionToken(userId)}` }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
