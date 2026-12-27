import * as v from "valibot";

const ESTIMATE_PATTERN = /^(0\.5|[1-9]\d{0,2})?$/;

export const estimateSchema = v.pipe(
  v.string(),
  // 全角で入力された数字も受け付ける
  v.normalize("NFKC"),
  v.trim(),
  v.regex(ESTIMATE_PATTERN, "0.5 または 1〜999 の整数で入力してください。"),
  v.transform((estimate) => (estimate === "" ? null : Number(estimate))),
);
