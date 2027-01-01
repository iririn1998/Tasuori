import { getToken } from "@clerk/react";
import type { AnyRouter } from "@tanstack/react-router";
import { queryClient } from "@/queryClient.ts";
import { createChangeApplier } from "./applyChange.ts";
import { createRealtimeConnection } from "./createRealtimeConnection.ts";
import { createViewingReporter } from "./createViewingReporter.ts";
import { presenceStore } from "./presenceStore.ts";

const connections = new Map<string, { dispose: () => void }>();

// 利用者ごとの接続。画面を描き直してもつなぎ直さないよう、QueryClient と同じく React の外で持つ
export const startRealtimeConnection = (userId: string, router: AnyRouter) => {
  if (connections.has(userId)) {
    return;
  }
  const applier = createChangeApplier(queryClient);
  const connection = createRealtimeConnection({
    getToken,
    onReady: () => {
      applier.applyReady();
      reporter.report();
    },
    onChange: applier.applyChange,
    onPresence: presenceStore.set,
    onDisconnect: presenceStore.clear,
  });
  const reporter = createViewingReporter(router, connection.send);
  connections.set(userId, {
    dispose: () => {
      reporter.dispose();
      connection.dispose();
      applier.dispose();
    },
  });
};

export const disposeRealtimeConnections = () => {
  for (const connection of connections.values()) {
    connection.dispose();
  }
  connections.clear();
};
