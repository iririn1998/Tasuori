import { formatDateTime } from "./formatDateTime.ts";

describe("formatDateTime", () => {
  it("端末のタイムゾーンで、年月日と時刻を 2 桁に揃えて返す", () => {
    expect(formatDateTime(new Date(2026, 0, 5, 9, 3).toISOString())).toBe("2026/01/05 09:03");
  });
});
