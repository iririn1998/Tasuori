import type { PresenceMessage } from "@/schema/realtimeMessageSchema.ts";

let snapshot: PresenceMessage | null = null;
const listeners = new Set<() => void>();

const update = (next: PresenceMessage | null) => {
  if (next === snapshot) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
};

// サーバーから最後に届いた、同じチームを開いている人の一覧
export const presenceStore = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => snapshot,
  set: (message: PresenceMessage) => update(message),
  clear: () => update(null),
};
