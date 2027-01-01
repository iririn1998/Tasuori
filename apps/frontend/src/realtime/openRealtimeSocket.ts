import * as v from "valibot";
import { realtimeMessageSchema, type RealtimeMessage } from "@/schema/realtimeMessageSchema.ts";

// サーバーは 15 分届かないと切る。トークンを 1 回取れなくても間に合う間隔にする
const REAUTH_INTERVAL_MS = 5 * 60_000;
// サーバーは 30 秒ごとに ping を送る。2 回続けて届かなければ、切れたとみなす
const SILENCE_TIMEOUT_MS = 70_000;

export type ClientMessage =
  | { type: "auth"; token: string }
  | { type: "viewing"; workspaceId: string | null; taskId: string | null };

type RealtimeSocketOptions = {
  getToken: () => Promise<string | null>;
  onMessage: (message: RealtimeMessage) => void;
  onClose: () => void;
};

// 1 回分の接続。トークンを取れないときも含め、つながらないか切れたら、onClose を 1 回だけ呼ぶ。
// close で自分から切ったときは呼ばない
export const openRealtimeSocket = ({ getToken, onMessage, onClose }: RealtimeSocketOptions) => {
  let socket: WebSocket | undefined;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;
  let reauthTimer: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const close = () => {
    closed = true;
    clearTimeout(silenceTimer);
    clearInterval(reauthTimer);
    socket?.close();
  };

  const handleClose = () => {
    if (!closed) {
      close();
      onClose();
    }
  };

  const waitForMessage = () => {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(handleClose, SILENCE_TIMEOUT_MS);
  };

  // オフラインでは例外、ログアウト済みでは null になる
  const fetchToken = () => getToken().catch(() => null);

  const send = (message: ClientMessage) => socket?.send(JSON.stringify(message));

  const reauthenticate = async () => {
    const token = await fetchToken();
    if (token && !closed) {
      send({ type: "auth", token });
    }
  };

  const open = async () => {
    waitForMessage();
    const token = await fetchToken();
    if (closed) {
      return;
    }
    if (!token) {
      handleClose();
      return;
    }
    socket = new WebSocket(`${location.origin.replace("http", "ws")}/api/realtime`);
    socket.addEventListener("open", () => {
      if (closed) {
        return;
      }
      send({ type: "auth", token });
      reauthTimer = setInterval(() => void reauthenticate(), REAUTH_INTERVAL_MS);
    });
    socket.addEventListener("message", ({ data }) => {
      if (closed) {
        return;
      }
      waitForMessage();
      // 知らない type や target は無視する。画面とサーバーの版がずれている間に届くことがある
      const message = v.safeParse(realtimeMessageSchema, data);
      if (message.success) {
        onMessage(message.output);
      }
    });
    socket.addEventListener("close", handleClose);
  };
  void open();

  return { send, close };
};
