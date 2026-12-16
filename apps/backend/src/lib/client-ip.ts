import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";

/** 回数制限に使う接続元 IP。リバースプロキシの後ろでは X-Forwarded-For の先頭を使う。 */
export const getClientIp = (c: Context, trustProxy: boolean): string => {
  if (trustProxy) {
    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    // app.request() で呼ぶテストなど、Node.js のソケットがない場合
    return "unknown";
  }
};
