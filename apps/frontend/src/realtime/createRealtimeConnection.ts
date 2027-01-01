import { random } from "es-toolkit";
import type { ChangedMessage, PresenceMessage } from "@/schema/realtimeMessageSchema.ts";
import { openRealtimeSocket, type ClientMessage } from "./openRealtimeSocket.ts";

const MIN_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 30_000;
const STABLE_AFTER_MS = 30_000;

// サーバーの再起動で全員が同時につながないよう、間隔をばらつかせる
const retryDelayOf = (failureCount: number) =>
  Math.min(MIN_RETRY_DELAY_MS * 2 ** failureCount, MAX_RETRY_DELAY_MS) * random(0.8, 1);

type RealtimeConnectionOptions = {
  getToken: () => Promise<string | null>;
  onReady: () => void;
  onChange: (message: ChangedMessage) => void;
  onPresence: (message: PresenceMessage) => void;
  onDisconnect: () => void;
};

// サーバーとの接続を、タブが見えている間だけ保つ
export const createRealtimeConnection = ({
  getToken,
  onReady,
  onChange,
  onPresence,
  onDisconnect,
}: RealtimeConnectionOptions) => {
  let socket: ReturnType<typeof openRealtimeSocket> | undefined;
  let isReady = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let stableTimer: ReturnType<typeof setTimeout> | undefined;
  let failureCount = 0;

  const disconnect = () => {
    clearTimeout(retryTimer);
    clearTimeout(stableTimer);
    socket?.close();
    socket = undefined;
    isReady = false;
    onDisconnect();
  };

  const connect = () => {
    disconnect();
    if (document.visibilityState === "hidden") {
      return;
    }
    socket = openRealtimeSocket({
      getToken,
      onMessage: (message) => {
        if (message.type === "ready") {
          // ready の直後に切られ続けたときに間隔が戻らないよう、しばらく続くのを待つ
          clearTimeout(stableTimer);
          stableTimer = setTimeout(() => {
            failureCount = 0;
          }, STABLE_AFTER_MS);
          isReady = true;
          onReady();
        } else if (message.type === "changed") {
          onChange(message);
        } else if (message.type === "presence") {
          onPresence(message);
        }
      },
      onClose: () => {
        disconnect();
        retryTimer = setTimeout(connect, retryDelayOf(failureCount));
        failureCount += 1;
      },
    });
  };

  // 通信が戻ったときは、つながっているように見えても切れていることがあるので、つなぎ直す
  window.addEventListener("online", connect);
  document.addEventListener("visibilitychange", connect);
  connect();

  return {
    // ログインを確かめ終わるまでは、サーバーが受け取れないので送らない
    send: (message: ClientMessage) => {
      if (isReady) {
        socket?.send(message);
      }
    },
    dispose: () => {
      window.removeEventListener("online", connect);
      document.removeEventListener("visibilitychange", connect);
      disconnect();
    },
  };
};
