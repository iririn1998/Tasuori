import { z } from "zod";

// 環境変数から設定を読む（apps/backend/.env.example を参照）

const booleanString = z.enum(["true", "false"]).transform((value) => value === "true");

const envSchema = z.object({
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  DATABASE_URL: z.string().min(1),
  /** 画面の URL。メール内のリンクと、更新操作・同期接続で許可するオリジンに使う。 */
  APP_URL: z.url().default("http://localhost:5173"),
  /** APP_URL 以外に許可するオリジン（カンマ区切り） */
  ALLOWED_ORIGINS: z.string().optional(),
  /** Cookie に Secure 属性を付けるか。localhost は Secure でも HTTP で動く。 */
  COOKIE_SECURE: booleanString.default(true),
  /** リバースプロキシの後ろで動かすとき、X-Forwarded-For から接続元 IP を取る */
  TRUST_PROXY: booleanString.default(false),
  MAIL_FROM: z.string().min(1).default("Tasuori <no-reply@tasuori.localhost>"),
  /** 設定すると Resend で送信する。未設定なら SMTP を使う。 */
  RESEND_API_KEY: z.string().min(1).optional(),
  SMTP_HOST: z.string().min(1).default("localhost"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: booleanString.default(false),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
});

export type MailTransportConfig =
  | { type: "resend"; apiKey: string }
  | { type: "smtp"; host: string; port: number; secure: boolean; user?: string; password?: string };

export type Config = {
  port: number;
  databaseUrl: string;
  appUrl: string;
  allowedOrigins: string[];
  cookieSecure: boolean;
  trustProxy: boolean;
  mail: { from: string; transport: MailTransportConfig };
};

export const loadConfig = (env: Record<string, string | undefined> = process.env): Config => {
  // `SMTP_USER=` のような空の値は未設定として扱う
  const result = envSchema.safeParse(
    Object.fromEntries(Object.entries(env).filter(([, value]) => value !== "")),
  );
  if (!result.success) {
    throw new Error(`環境変数が正しくありません:\n${z.prettifyError(result.error)}`);
  }
  const parsed = result.data;
  const appUrl = parsed.APP_URL.replace(/\/+$/, "");
  const extraOrigins = (parsed.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => new URL(origin).origin);
  return {
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    appUrl,
    allowedOrigins: [...new Set([new URL(appUrl).origin, ...extraOrigins])],
    cookieSecure: parsed.COOKIE_SECURE,
    trustProxy: parsed.TRUST_PROXY,
    mail: {
      from: parsed.MAIL_FROM,
      transport: parsed.RESEND_API_KEY
        ? { type: "resend", apiKey: parsed.RESEND_API_KEY }
        : {
            type: "smtp",
            host: parsed.SMTP_HOST,
            port: parsed.SMTP_PORT,
            secure: parsed.SMTP_SECURE,
            user: parsed.SMTP_USER,
            password: parsed.SMTP_PASSWORD,
          },
    },
  };
};
