import * as v from "valibot";
import { realtimeMessageSchema } from "./realtimeMessageSchema.ts";

const changed = { type: "changed", workspaceId: "workspace-1", target: "tasks" };

describe("realtimeMessageSchema", () => {
  it.each([
    { type: "ready" },
    { type: "ping" },
    changed,
    { ...changed, target: "members" },
    { ...changed, target: "workspaces" },
  ])("%o を受け付ける", (message) => {
    expect(v.parse(realtimeMessageSchema, JSON.stringify(message))).toEqual(message);
  });

  it.each([
    ["JSON ではない", "{"],
    ["知らない type", JSON.stringify({ type: "presence" })],
    ["知らない target", JSON.stringify({ ...changed, target: "comments" })],
    ["チームの ID がない", JSON.stringify({ type: "changed", target: "tasks" })],
    ["文字ではない", new Blob()],
  ])("%sものは受け付けない", (_, data) => {
    expect(v.safeParse(realtimeMessageSchema, data).success).toBe(false);
  });
});
