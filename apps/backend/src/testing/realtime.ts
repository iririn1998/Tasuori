import { onTestFinished } from "vitest";
import type { Hub } from "../realtime/hub.ts";
import type { ServerMessage } from "../realtime/messages.ts";

// 利用者ごとに画面を 1 つずつつなぎ、届いたメッセージを集める
export const recordMessages = (hub: Hub, userIds: string[]) =>
  Object.fromEntries(
    userIds.map((userId) => {
      const messages: ServerMessage[] = [];
      onTestFinished(
        hub.add(userId, { send: (data) => messages.push(JSON.parse(data) as ServerMessage) }),
      );
      return [userId, messages];
    }),
  );
