import * as v from "valibot";
import { avatarSchema } from "./avatarSchema.ts";

const messagesOf = (file: File) =>
  v.safeParse(avatarSchema, file).issues?.map((issue) => issue.message) ?? [];

const createFile = ({ type = "image/png", size = 1 }) =>
  new File([new Uint8Array(size)], "avatar", { type });

describe("avatarSchema", () => {
  it.each(["image/png", "image/jpeg", "image/gif", "image/webp"])("%s の画像は通る", (type) => {
    expect(messagesOf(createFile({ type }))).toEqual([]);
  });

  it.each(["image/svg+xml", "image/heic", "application/pdf", ""])(
    "形式が「%s」なら、対応している形式の画像を求める",
    (type) => {
      expect(messagesOf(createFile({ type }))).toEqual([
        "PNG・JPEG・GIF・WebP の画像を選んでください。",
      ]);
    },
  );

  it("10MB までは通り、超えたら 10MB 以下の画像を求める", () => {
    expect(messagesOf(createFile({ size: 10_000_000 }))).toEqual([]);
    expect(messagesOf(createFile({ size: 10_000_001 }))).toEqual([
      "10MB 以下の画像を選んでください。",
    ]);
  });
});
