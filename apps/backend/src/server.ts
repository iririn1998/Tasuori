import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { getRequestListener } from "@hono/node-server";
import { createApp } from "./app.ts";
import type { AppDeps } from "./context.ts";
import { SyncServer, type SyncServerOptions } from "./sync/server.ts";

export type BackendServer = {
  httpServer: Server;
  sync: SyncServer;
  app: ReturnType<typeof createApp>;
  listen: (port: number, hostname?: string) => Promise<AddressInfo>;
  close: () => Promise<void>;
};

/** HTTP API と同期サーバー（WebSocket）を同じポートで動かす */
export const createBackendServer = (
  deps: Omit<AppDeps, "sync">,
  syncOptions: Partial<Omit<SyncServerOptions, "db" | "clock" | "allowedOrigins">> = {},
): BackendServer => {
  const sync = new SyncServer({
    db: deps.db,
    clock: deps.clock,
    allowedOrigins: deps.config.allowedOrigins,
    ...syncOptions,
  });
  const app = createApp({ ...deps, sync: sync.gateway });
  const httpServer = createServer(getRequestListener(app.fetch));
  httpServer.on("upgrade", sync.handleUpgrade);

  return {
    httpServer,
    sync,
    app,
    listen: (port, hostname) =>
      new Promise((resolve, reject) => {
        httpServer.once("error", reject);
        httpServer.listen(port, hostname, () => {
          httpServer.off("error", reject);
          resolve(httpServer.address() as AddressInfo);
        });
      }),
    close: async () => {
      const closed = new Promise<void>((resolve) => httpServer.close(() => resolve()));
      // 未保存の同期文書を保存してから接続を閉じる
      await sync.close();
      httpServer.closeAllConnections();
      await closed;
      await deps.background.drain();
    },
  };
};
