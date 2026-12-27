import { formatInvitationExpiry } from "./formatInvitationExpiry.ts";

describe("formatInvitationExpiry", () => {
  it("端末のタイムゾーンで、月日と時刻を返す", () => {
    expect(formatInvitationExpiry(new Date(2027, 0, 3, 9, 5).toISOString())).toBe(
      "1月3日 09:05 まで",
    );
  });
});
