import { WebSocketServer } from "ws";

const MAX_MESSAGE_BYTES = 16 * 1024;
const GOING_AWAY = 1001;
const CLOSE_TIMEOUT_MS = 1000;

export const createWebSocketServer = () =>
  new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

// 接続が残っていると HTTP サーバーを止められない。応答しない接続は、待たずに切る
export const closeConnections = (server: WebSocketServer) => {
  for (const socket of server.clients) {
    socket.close(GOING_AWAY);
  }
  setTimeout(() => {
    for (const socket of server.clients) {
      socket.terminate();
    }
  }, CLOSE_TIMEOUT_MS).unref();
};
