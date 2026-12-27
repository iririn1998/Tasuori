import { confirmMembership } from "@/api/confirmMembership.ts";
import * as api from "@/api/tasks.ts";
import { queryClient } from "@/queryClient.ts";
import { createTaskSyncRegistry, type TaskSyncRegistry } from "./createTaskSyncRegistry.ts";

const registries = new Map<string, TaskSyncRegistry>();

// 利用者ごとの同期。画面を描き直しても作り直さないよう、QueryClient と同じく React の外で持つ
export const getTaskSyncRegistry = (userId: string) => {
  const existing = registries.get(userId);
  if (existing) {
    return existing;
  }
  const registry = createTaskSyncRegistry({
    userId,
    api,
    queryClient,
    isMember: confirmMembership,
  });
  registries.set(userId, registry);
  return registry;
};

export const disposeTaskSyncRegistries = () => {
  for (const registry of registries.values()) {
    registry.dispose();
  }
  registries.clear();
};
