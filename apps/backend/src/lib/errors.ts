import type { ApiErrorCode, ApiErrorResponse } from "@tasuori/shared";
import type { ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

type ApiErrorOptions = {
  issues?: Array<{ path: string; message: string }>;
  headers?: Record<string, string>;
};

/** API のエラー応答（{ error: { code, message } }）として返す例外 */
export class ApiError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: ApiErrorCode;
  readonly options: ApiErrorOptions;

  constructor(
    status: ContentfulStatusCode,
    code: ApiErrorCode,
    message: string,
    options: ApiErrorOptions = {},
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.options = options;
  }
}

export const unauthenticated = () => new ApiError(401, "UNAUTHENTICATED", "ログインしてください");
export const notFound = (message = "見つかりません") => new ApiError(404, "NOT_FOUND", message);
export const invalidToken = () =>
  new ApiError(400, "INVALID_TOKEN", "URL が無効です。期限切れか、すでに使用されています");

const errorBody = (
  code: ApiErrorCode,
  message: string,
  issues?: ApiErrorOptions["issues"],
): ApiErrorResponse => ({
  error: issues ? { code, message, issues } : { code, message },
});

export const handleError: ErrorHandler = (error, c) => {
  if (error instanceof ApiError) {
    return c.json(
      errorBody(error.code, error.message, error.options.issues),
      error.status,
      error.options.headers,
    );
  }
  if (error instanceof HTTPException) {
    // CSRF 対策の拒否（403）や壊れた JSON（400）など、Hono の組み込みミドルウェアが投げるもの
    const code: ApiErrorCode =
      error.status === 403
        ? "FORBIDDEN"
        : error.status === 400
          ? "VALIDATION_FAILED"
          : "INTERNAL_ERROR";
    const status = (
      error.status >= 400 && error.status < 600 ? error.status : 500
    ) as ContentfulStatusCode;
    return c.json(
      errorBody(code, error.status === 403 ? "許可されていない要求です" : error.message),
      status,
    );
  }
  console.error(error);
  return c.json(errorBody("INTERNAL_ERROR", "サーバーでエラーが発生しました"), 500);
};

export const handleNotFound: NotFoundHandler = (c) =>
  c.json(errorBody("NOT_FOUND", "見つかりません"), 404);
