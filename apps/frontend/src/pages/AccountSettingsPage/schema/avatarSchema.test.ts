import * as v from "valibot";
import { avatarSchema } from "./avatarSchema.ts";

const MAX_SIZE = 10 * 1024 * 1024;

const createFile = ({ type = "image/png", size = 1 } = {}) =>
  new File([new Uint8Array(size)], "avatar", { type });

const messagesOf = (input: unknown) => {
  const result = v.safeParse(avatarSchema, input);
  return result.success ? [] : result.issues.map((issue) => issue.message);
};

describe("avatarSchema", () => {
  it.each(["image/jpeg", "image/png", "image/gif", "image/webp"])("%s なら通る", (type) => {
    expect(messagesOf(createFile({ type }))).toEqual([]);
  });

  it.each(["image/svg+xml", "application/pdf", ""])(
    "ファイルの種類が「%s」なら、対応している画像を求める",
    (type) => {
      expect(messagesOf(createFile({ type }))).toEqual([
        "JPEG・PNG・GIF・WebP の画像を選択してください。",
      ]);
    },
  );

  it("10 MB までは通り、超えたら 10 MB 以内を求める", () => {
    expect(messagesOf(createFile({ size: MAX_SIZE }))).toEqual([]);
    expect(messagesOf(createFile({ size: MAX_SIZE + 1 }))).toEqual([
      "画像は 10 MB 以内のものを選択してください。",
    ]);
  });
});
