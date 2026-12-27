import * as v from "valibot";
import { estimateSchema } from "./estimateSchema.ts";

describe("estimateSchema", () => {
  it.each([
    ["0.5", 0.5],
    ["1", 1],
    [" 12 ", 12],
    ["３", 3],
    ["999", 999],
    ["", null],
  ])("「%s」を %j に変換する", (input, output) => {
    expect(v.parse(estimateSchema, input)).toBe(output);
  });

  it.each(["0", "1.5", "-1", "0.50", "1日", "1e3", "1000"])("「%s」は受け付けない", (input) => {
    const result = v.safeParse(estimateSchema, input);
    expect(result.issues?.map((issue) => issue.message)).toEqual([
      "0.5 または 1〜999 の整数で入力してください。",
    ]);
  });
});
