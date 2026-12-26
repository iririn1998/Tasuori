import { getToken } from "@clerk/react";

// 409 は、断られた理由を code で返す（WORKSPACE_LIMIT_REACHED など）
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code?: string) {
    super(`API の呼び出しに失敗しました（${status}）。`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
};

// Clerk のセッショントークンを付けて backend の API を呼ぶ
export const requestApi = async <T>(
  path: string,
  { method = "GET", body }: RequestOptions = {},
): Promise<T> => {
  const token = await getToken();
  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const code =
      response.status === 409 ? ((await response.json()) as { code: string }).code : undefined;
    throw new ApiError(response.status, code);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
};
