import { act } from "react";
import { renderHook } from "@/test/renderHook.ts";
import { useToday } from "./useToday.ts";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useToday", () => {
  it("端末の日付を YYYY-MM-DD で返す", () => {
    vi.setSystemTime(new Date(2027, 0, 5, 0, 30));
    expect(renderHook(useToday).current).toBe("2027-01-05");
  });

  it("画面を開いたまま日付が変わったら、新しい日付を返す", () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 30));
    const result = renderHook(useToday);
    expect(result.current).toBe("2026-12-31");

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe("2027-01-01");
  });
});
