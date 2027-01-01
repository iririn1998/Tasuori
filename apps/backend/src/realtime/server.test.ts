import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { drizzle } from "drizzle-orm/postgres-js";
import { expect, it } from "vitest";
import { WebSocket } from "ws";
import { createTestApp } from "../testing/app.ts";
import { TEST_APP_ORIGIN } from "../testing/session.ts";
import { closeConnections, createWebSocketServer } from "./server.ts";

const start = async () => {
  const webSocketServer = createWebSocketServer();
  const server = serve({
    fetch: createTestApp(drizzle.mock()).fetch,
    port: 0,
    websocket: { server: webSocketServer },
  });
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  const connect = async () => {
    const socket = new WebSocket(`ws://localhost:${port}/api/realtime`, {
      origin: TEST_APP_ORIGIN,
    });
    await once(socket, "open");
    return socket;
  };
  const stop = async () => {
    closeConnections(webSocketServer);
    server.close();
    await once(server, "close");
  };
  return { connect, stop };
};

it("つながっている画面に知らせて切り、サーバーを止める", async () => {
  const { connect, stop } = await start();
  const socket = await connect();
  const closed = once(socket, "close");

  await stop();

  const [code] = await closed;
  expect(code).toBe(1001);
});

it("応答しない接続が残っていても、1 秒ほどでサーバーが止まる", async () => {
  const { connect, stop } = await start();
  const socket = await connect();
  socket.pause();

  const startedAt = performance.now();
  await stop();

  expect(performance.now() - startedAt).toBeLessThan(2000);
  socket.terminate();
});
