import { ApiError } from "@/api/requestApi.ts";

// サーバーに断られた変更は、送り直しても通らないので取り消す。
// 通信エラー・5xx・429 と、ログインし直せば通る 401 は、変更を残して送り直す
export const isRejected = (error: unknown) =>
  error instanceof ApiError &&
  error.status >= 400 &&
  error.status < 500 &&
  error.status !== 401 &&
  error.status !== 429;
