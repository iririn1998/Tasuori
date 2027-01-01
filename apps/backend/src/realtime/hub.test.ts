import { describe, expect, it, vi } from "vitest";
import { createHub } from "./hub.ts";

const changed = { type: "changed", workspaceId: "workspace", target: "tasks" } as const;

describe("createHub", () => {
  it("指定した利用者の、すべての接続に送る", () => {
    const hub = createHub();
    const [first, second, other] = [{ send: vi.fn() }, { send: vi.fn() }, { send: vi.fn() }];
    hub.add("user_me", first);
    hub.add("user_me", second);
    hub.add("user_other", other);

    hub.send(["user_me", "user_absent"], changed);

    expect(first.send).toHaveBeenCalledExactlyOnceWith(JSON.stringify(changed));
    expect(second.send).toHaveBeenCalledExactlyOnceWith(JSON.stringify(changed));
    expect(other.send).not.toHaveBeenCalled();
  });

  it("外した接続には送らず、同じ利用者のほかの接続には送る", () => {
    const hub = createHub();
    const [first, second] = [{ send: vi.fn() }, { send: vi.fn() }];
    const removeFirst = hub.add("user_me", first);
    hub.add("user_me", second);
    removeFirst();

    hub.send(["user_me"], changed);

    expect(first.send).not.toHaveBeenCalled();
    expect(second.send).toHaveBeenCalledOnce();
  });
});
