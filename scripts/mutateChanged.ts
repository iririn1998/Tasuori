import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { matchesGlob } from "node:path";

const base = process.argv[2];
if (!base) throw new Error("比較元のコミットを指定してください");

const { mutate } = JSON.parse(readFileSync("stryker.config.json", "utf8")) as { mutate: string[] };
const excludes = mutate
  .filter((pattern) => pattern.startsWith("!"))
  .map((pattern) => pattern.slice(1));
const includes = mutate.filter((pattern) => !pattern.startsWith("!"));

const changedFiles = execFileSync(
  "git",
  ["diff", "--name-only", "-z", "--relative", "--no-renames", "--merge-base", base],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);

// テストやストーリーの変更では、同じ場所にある元のファイルを対象にする
const testSuffix = /(\.browser)?\.(test|stories)\.tsx?$/;
const candidates = changedFiles.flatMap((file) =>
  testSuffix.test(file) ? [".ts", ".tsx"].map((ext) => file.replace(testSuffix, ext)) : [file],
);

const targets = [...new Set(candidates)].filter(
  (file) =>
    existsSync(file) &&
    includes.some((pattern) => matchesGlob(file, pattern)) &&
    !excludes.some((pattern) => matchesGlob(file, pattern)),
);

if (targets.length === 0) {
  console.log("変更したファイルに Mutation Test の対象がないため、実行しません");
} else {
  execFileSync("stryker", ["run", "--allowEmpty", "--mutate", targets.join(",")], {
    stdio: "inherit",
  });
}
