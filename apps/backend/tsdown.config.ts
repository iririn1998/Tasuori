import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  platform: "node",
  format: "esm",
  // packages/shared は TypeScript のソースを公開しているため、成果物に取り込む
  deps: {
    alwaysBundle: ["@tasuori/shared"],
  },
});
