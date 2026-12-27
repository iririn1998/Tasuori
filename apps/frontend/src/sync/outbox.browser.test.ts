import { describe, expect, it } from "vitest";
import { createFakeTaskServer } from "@/test/createFakeTaskServer.ts";
import { leaveUnsentChange } from "@/test/leaveUnsentChange.ts";
import { clearOutbox, clearOutboxes, countOutboxes } from "./outbox.ts";

describe("outbox", () => {
  it("開いていないチームの分も含めて未送信の変更を数え、まとめて消す。ほかの人の変更は残す", async () => {
    const server = createFakeTaskServer();
    const userId = crypto.randomUUID();
    const otherUserId = crypto.randomUUID();
    await leaveUnsentChange(server, { userId, workspaceId: crypto.randomUUID() }, "A");
    await leaveUnsentChange(server, { userId, workspaceId: crypto.randomUUID() }, "B");
    await leaveUnsentChange(server, { userId: otherUserId, workspaceId: crypto.randomUUID() }, "C");
    expect(await countOutboxes(userId)).toBe(2);

    await clearOutboxes(userId);

    expect(await countOutboxes(userId)).toBe(0);
    expect(await countOutboxes(otherUserId)).toBe(1);
  });

  it("チームの未送信の変更を消し、消した数を返す", async () => {
    const server = createFakeTaskServer();
    const account = { userId: crypto.randomUUID(), workspaceId: crypto.randomUUID() };
    await leaveUnsentChange(server, account, "A");

    expect(await clearOutbox(account.userId, account.workspaceId)).toBe(1);
    expect(await clearOutbox(account.userId, account.workspaceId)).toBe(0);
  });
});
