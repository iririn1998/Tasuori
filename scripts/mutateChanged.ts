import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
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
  ["diff", "--name-only", "-z", "--relative", "--diff-filter=d", base, "HEAD"],
  { encoding: "utf8" },
).split("\0");

const targets = changedFiles.filter(
  (file) =>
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
