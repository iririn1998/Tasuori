import { createClerkClient } from "@clerk/backend";
import { upgradeWebSocket, type WebSocketLike } from "@hono/node-server";
import { Hono } from "hono";
import type { WSContext } from "hono/ws";
import { WebSocket } from "ws";
import type { Hub } from "./hub.ts";
import { readClientMessage, type ServerMessage } from "./messages.ts";
import type { Presence } from "./presence.ts";

type Connection = WSContext<WebSocketLike>;

const UNAUTHORIZED = 4401;
const INVALID_MESSAGE = 1008;
const INTERNAL_ERROR = 1011;

const SECOND = 1000;
const AUTH_TIMEOUT_MS = 5 * SECOND;
const REAUTH_TIMEOUT_MS = 15 * 60 * SECOND;
const PING_INTERVAL_MS = 30 * SECOND;

type Dependencies = {
  appOrigin: string;
  clerk: { secretKey: string; publishableKey: string; jwtKey?: string };
  hub: Hub;
  presence: Presence;
};

// HTTP の API（clerkMiddleware）と同じ確かめ方にして、判定をそろえる
const createTokenVerifier = ({ appOrigin, clerk }: Pick<Dependencies, "appOrigin" | "clerk">) => {
  const client = createClerkClient(clerk);

  const toHeaders = (token: string) => {
    try {
      return new Headers({ Authorization: `Bearer ${token}` });
    } catch {
      // ヘッダーに使えない文字が入っている
      return undefined;
    }
  };

  return async (token: string) => {
    const headers = toHeaders(token);
    if (!headers) {
      return undefined;
    }
    const state = await client.authenticateRequest(new Request(appOrigin, { headers }), {
      authorizedParties: [appOrigin],
    });
    return state.toAuth()?.userId ?? undefined;
  };
};

const send = (ws: Connection, message: ServerMessage) => ws.send(JSON.stringify(message));

export const realtimeRoutes = ({ appOrigin, clerk, hub, presence }: Dependencies) => {
  const verifyToken = createTokenVerifier({ appOrigin, clerk });

  const createConnection = () => {
    let userId: string | undefined;
    let latestAuthId = 0;
    let authTimer: NodeJS.Timeout | undefined;
    let pingTimer: NodeJS.Timeout | undefined;
    let removeFromHub = () => {};
    let visit: ReturnType<Presence["join"]> | undefined;

    const requireAuthWithin = (ws: Connection, timeoutMs: number) => {
      clearTimeout(authTimer);
      authTimer = setTimeout(() => ws.close(UNAUTHORIZED), timeoutMs);
    };

    const authenticate = async (ws: Connection, token: string) => {
      latestAuthId += 1;
      const authId = latestAuthId;
      // 確かめている間に、切れたか、次のトークンが届いた
      const isOutdated = () => ws.readyState !== WebSocket.OPEN || authId !== latestAuthId;
      try {
        const verifiedId = await verifyToken(token);
        if (isOutdated()) {
          return;
        }
        if (!verifiedId || (userId && verifiedId !== userId)) {
          ws.close(UNAUTHORIZED);
          return;
        }
        requireAuthWithin(ws, REAUTH_TIMEOUT_MS);
        // 画面は ready を受け取るたびに全件を取り直すので、送り直しには返さない
        if (!userId) {
          userId = verifiedId;
          removeFromHub = hub.add(userId, ws);
          visit = presence.join(userId, ws);
          send(ws, { type: "ready" });
        }
      } catch (error) {
        console.error("ログインを確かめられませんでした", error);
        if (!isOutdated()) {
          ws.close(INTERNAL_ERROR);
        }
      }
    };

    // 次の回までに応答がなければ切る。WebSocket の ping は画面から見えないので、メッセージでも送る
    const startPing = (ws: Connection) => {
      const socket = ws.raw as WebSocket;
      let isAlive = true;
      socket.on("pong", () => {
        isAlive = true;
      });
      pingTimer = setInterval(() => {
        if (!isAlive) {
          socket.terminate();
          return;
        }
        isAlive = false;
        socket.ping();
        send(ws, { type: "ping" });
      }, PING_INTERVAL_MS);
    };

    return {
      onOpen: (_event: Event, ws: Connection) => {
        requireAuthWithin(ws, AUTH_TIMEOUT_MS);
        startPing(ws);
      },
      onMessage: ({ data }: { data: unknown }, ws: Connection) => {
        // 切ると決めた後に届いた分は読まない
        if (ws.readyState !== WebSocket.OPEN) {
          return;
        }
        const message = readClientMessage(data);
        if (message === "UNKNOWN") {
          return;
        }
        if (message === "INVALID") {
          ws.close(INVALID_MESSAGE);
          return;
        }
        if (message.type === "viewing") {
          void visit?.move(message.viewing);
          return;
        }
        void authenticate(ws, message.token);
      },
      onClose: () => {
        clearTimeout(authTimer);
        clearInterval(pingTimer);
        removeFromHub();
        visit?.leave();
      },
    };
  };

  return new Hono().get(
    "/",
    async (c, next) => {
      if (c.req.header("Origin") !== appOrigin) {
        return c.json({ error: "Forbidden" }, 403);
      }
      await next();
    },
    upgradeWebSocket(createConnection),
  );
};
