type Env = Record<string, string | undefined>;

const required = (env: Env, name: string) => {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} が設定されていません`);
  }
  return value;
};

const readInvitationEmailKey = (env: Env) => {
  const value = required(env, "INVITATION_EMAIL_HMAC_KEY");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new Error("INVITATION_EMAIL_HMAC_KEY は Base64 で設定してください");
  }
  const key = Buffer.from(value, "base64");
  if (key.length < 32) {
    throw new Error("INVITATION_EMAIL_HMAC_KEY は 32 バイト以上にしてください");
  }
  return key;
};

// 起動時に環境変数を読み、足りなければ起動させない。エラーの文言に値は含めない
export const readConfig = (env: Env) => ({
  port: Number(env.PORT ?? 3000),
  appOrigin: env.APP_ORIGIN ?? "http://localhost:5173",
  databaseUrl: required(env, "DATABASE_URL"),
  clerk: {
    secretKey: required(env, "CLERK_SECRET_KEY"),
    publishableKey: required(env, "CLERK_PUBLISHABLE_KEY"),
    jwtKey: env.CLERK_JWT_KEY,
  },
  invitationEmailKey: readInvitationEmailKey(env),
});
