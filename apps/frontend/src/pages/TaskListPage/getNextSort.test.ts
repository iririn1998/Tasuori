import { getNextSort } from "./getNextSort.ts";

describe("getNextSort", () => {
  it("同じ項目を選ぶたびに、逆順、手動順の順に切り替える", () => {
    const first = getNextSort({ sort: "manual", reverse: false }, "dueDate");
    expect(first).toEqual({ sort: "dueDate", reverse: false });
    const second = getNextSort(first, "dueDate");
    expect(second).toEqual({ sort: "dueDate", reverse: true });
    expect(getNextSort(second, "dueDate")).toEqual({ sort: "manual", reverse: false });
  });

  it("逆順のときに別の項目を選ぶと、その項目の最初の順に戻す", () => {
    expect(getNextSort({ sort: "dueDate", reverse: true }, "priority")).toEqual({
      sort: "priority",
      reverse: false,
    });
  });
});
