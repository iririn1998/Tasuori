export type Credentials = {
  email: string;
  password: string;
};

export type LoginResult = { ok: true } | { ok: false; message: string };

export const login = async (credentials: Credentials): Promise<LoginResult> => {
  let response: Response;
  try {
    response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
  } catch {
    return {
      ok: false,
      message: "サーバーに接続できませんでした。通信環境を確認して、もう一度お試しください。",
    };
  }

  if (response.ok) {
    return { ok: true };
  }
  if (response.status === 401) {
    return { ok: false, message: "メールアドレスまたはパスワードが正しくありません。" };
  }
  return { ok: false, message: "ログインできませんでした。時間をおいて、もう一度お試しください。" };
};
