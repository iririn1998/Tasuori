import type { ServerMessage } from "./messages.ts";

type Connection = { send: (data: string) => void };

// ログインを確かめた接続の一覧。サーバーは 1 台の前提で、メモリー上に持つ
export const createHub = () => {
  const connections = new Map<Connection, string>();

  return {
    // 一覧から外す関数を返す
    add: (userId: string, connection: Connection) => {
      connections.set(connection, userId);
      return () => {
        connections.delete(connection);
      };
    },
    send: (userIds: string[], message: ServerMessage) => {
      const data = JSON.stringify(message);
      for (const [connection, userId] of connections) {
        if (userIds.includes(userId)) {
          connection.send(data);
        }
      }
    },
  };
};

export type Hub = ReturnType<typeof createHub>;
