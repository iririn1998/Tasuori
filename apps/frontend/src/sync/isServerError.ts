import { ApiError } from "@/api/requestApi.ts";

// サーバーの不調で送れなかった。続くときは「保存失敗」として知らせる
export const isServerError = (error: unknown) =>
  error instanceof ApiError && (error.status >= 500 || error.status === 429);
