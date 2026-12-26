import { createApp, type AppDependencies } from "../app.ts";
import type { Database } from "../db/client.ts";
import { createSessionToken, TEST_APP_ORIGIN, testClerkKeys } from "./session.ts";
import { createFakeUserDirectory } from "./users.ts";

export const createTestApp = (db: Database, overrides: Partial<AppDependencies> = {}) =>
  createApp({
    appOrigin: TEST_APP_ORIGIN,
    db,
    users: createFakeUserDirectory(),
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
