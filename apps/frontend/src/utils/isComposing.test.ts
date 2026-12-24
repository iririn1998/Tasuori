import { isComposing } from "./isComposing.ts";

describe("isComposing", () => {
  it.each([
    ["変換中のキー", { isComposing: true }, true],
    ["Safari で変換を確定する Enter", { key: "Enter", keyCode: 229 }, true],
    ["変換していないときの Enter", { key: "Enter", keyCode: 13 }, false],
  ])("%s", (_name, init, expected) => {
    expect(isComposing(new KeyboardEvent("keydown", init))).toBe(expected);
  });
});
