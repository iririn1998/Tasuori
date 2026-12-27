import { describe, expect, it } from "vitest";
import { createFakeTaskServer } from "@/test/createFakeTaskServer.ts";
import { leaveUnsentChange } from "@/test/leaveUnsentChange.ts";
import { clearOutbox } from "./outbox.ts";

describe("outbox", () => {
  it("チームの未送信の変更を消し、消した数を返す", async () => {
    const server = createFakeTaskServer();
    const account = { userId: crypto.randomUUID(), workspaceId: crypto.randomUUID() };
    await leaveUnsentChange(server, account, "A");

    expect(await clearOutbox(account.userId, account.workspaceId)).toBe(1);
    expect(await clearOutbox(account.userId, account.workspaceId)).toBe(0);
  });
});
