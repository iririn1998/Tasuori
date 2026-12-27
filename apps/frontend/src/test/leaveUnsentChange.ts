import { QueryClient } from "@tanstack/react-query";
import { expect } from "vitest";
import { createTaskSync } from "@/sync/createTaskSync.ts";
import type { FakeTaskServer } from "./createFakeTaskServer.ts";
import { ManualOnlineDetector } from "./ManualOnlineDetector.ts";

// オフラインのタブでタスクを作って閉じ、端末に未送信の変更を残す
export const leaveUnsentChange = async (
  server: FakeTaskServer,
  account: { userId: string; workspaceId: string },
  title: string,
) => {
  const onlineDetector = new ManualOnlineDetector();
  onlineDetector.setOnline(false);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const sync = createTaskSync({ ...account, api: server.api, queryClient, onlineDetector });
  await sync.open().preload();
  await expect.poll(() => sync.executor.isOfflineEnabled).toBe(true);
  sync.actions.addTask({ title, parentTaskId: null });
  await expect.poll(() => sync.executor.getPendingCount()).toBe(1);
  sync.dispose();
  queryClient.clear();
};
