import { ApiError } from "@/api/requestApi.ts";
import { isServerError } from "./isServerError.ts";

describe("isServerError", () => {
  it.each([429, 500, 502, 503])("%i は、サーバーのエラーとして扱う", (status) => {
    expect(isServerError(new ApiError(status))).toBe(true);
  });

  it.each([400, 401, 404])("%i は、サーバーのエラーとして扱わない", (status) => {
    expect(isServerError(new ApiError(status))).toBe(false);
  });

  it("通信エラーは、サーバーのエラーとして扱わない", () => {
    expect(isServerError(new TypeError("Failed to fetch"))).toBe(false);
  });
});
