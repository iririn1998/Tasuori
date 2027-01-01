import { drizzle } from "drizzle-orm/postgres-js";
import { expect, it, vi } from "vitest";
import { createHub } from "./hub.ts";
import { createNotifier } from "./notifier.ts";
import { createPresence } from "./presence.ts";

it("相手を調べられなくても、失敗にせずログに残す", async () => {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const notifier = createNotifier({
    db: drizzle.mock(),
    hub: createHub(),
    presence: createPresence({ isMember: async () => true }),
  });

  await expect(notifier.notifyMembers("workspace", "tasks")).resolves.toBeUndefined();

  expect(consoleError).toHaveBeenCalledOnce();
  consoleError.mockRestore();
});
