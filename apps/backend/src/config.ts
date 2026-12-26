type Env = Record<string, string | undefined>;

const required = (env: Env, name: string) => {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} が設定されていません`);
  }
  return value;
};

// 起動時に環境変数を読み、足りなければ起動させない
export const readConfig = (env: Env) => ({
  port: Number(env.PORT ?? 3000),
  appOrigin: env.APP_ORIGIN ?? "http://localhost:5173",
  databaseUrl: required(env, "DATABASE_URL"),
  clerk: {
    secretKey: required(env, "CLERK_SECRET_KEY"),
    publishableKey: required(env, "CLERK_PUBLISHABLE_KEY"),
    jwtKey: env.CLERK_JWT_KEY,
  },
});
