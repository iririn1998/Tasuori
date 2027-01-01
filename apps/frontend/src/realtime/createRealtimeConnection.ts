import { random } from "es-toolkit";
import type { ChangedMessage } from "@/schema/realtimeMessageSchema.ts";
import { openRealtimeSocket } from "./openRealtimeSocket.ts";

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
};

// サーバーとの接続を、タブが見えている間だけ保つ
export const createRealtimeConnection = ({
  getToken,
  onReady,
  onChange,
}: RealtimeConnectionOptions) => {
  let socket: { close: () => void } | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let stableTimer: ReturnType<typeof setTimeout> | undefined;
  let failureCount = 0;

  const disconnect = () => {
    clearTimeout(retryTimer);
    clearTimeout(stableTimer);
    socket?.close();
    socket = undefined;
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
          onReady();
        } else if (message.type === "changed") {
          onChange(message);
        }
      },
      onClose: () => {
        clearTimeout(stableTimer);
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
    dispose: () => {
      window.removeEventListener("online", connect);
      document.removeEventListener("visibilitychange", connect);
      disconnect();
    },
  };
};
