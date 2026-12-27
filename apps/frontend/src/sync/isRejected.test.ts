import { ApiError } from "@/api/requestApi.ts";
import { isRejected } from "./isRejected.ts";

describe("isRejected", () => {
  it.each([400, 403, 404, 409, 422])("%i は、断られた変更として扱う", (status) => {
    expect(isRejected(new ApiError(status))).toBe(true);
  });

  it.each([401, 429, 500, 503])("%i は、送り直す変更として扱う", (status) => {
    expect(isRejected(new ApiError(status))).toBe(false);
  });

  it("通信エラーは、送り直す変更として扱う", () => {
    expect(isRejected(new TypeError("Failed to fetch"))).toBe(false);
  });
});
