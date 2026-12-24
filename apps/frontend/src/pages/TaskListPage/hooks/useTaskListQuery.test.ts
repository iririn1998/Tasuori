import { act } from "react";
import { renderHook } from "@/test/renderHook.ts";
import { useTaskListQuery } from "./useTaskListQuery.ts";

const setQuery = vi.fn();

vi.mock("@/hooks/useUrlQuery.ts", () => ({
  useUrlQuery: () => ({ query: {}, setQuery }),
}));

describe("useTaskListQuery", () => {
  it("変更した条件で、履歴を増やさずに URL を更新する", () => {
    const result = renderHook(useTaskListQuery);
    act(() => result.current.changeQuery({ keyword: "ログイン", status: ["todo"] }));
    expect(setQuery).toHaveBeenLastCalledWith(
      { keyword: "ログイン", status: ["todo"] },
      { replace: true },
    );
  });

  it("デフォルト値に戻した条件は、URL から取り除く", () => {
    const result = renderHook(useTaskListQuery);
    act(() => result.current.changeQuery({ keyword: "", status: [], layout: "tree" }));
    expect(setQuery).toHaveBeenLastCalledWith(
      { keyword: undefined, status: undefined, layout: undefined },
      { replace: true },
    );
  });
});
