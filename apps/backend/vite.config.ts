import { defineConfig } from "vite-plus";

// lint / fmt はワークスペースルートの vite.config.ts（設定の中身は packages/config）で管理する
// https://viteplus.dev/guide/pack
export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    platform: "node",
    format: "esm",
    // packages/shared は TypeScript のソースを公開しているため、成果物に取り込む
    deps: {
      alwaysBundle: ["@tasuori/shared"],
    },
  },
  test: {
    environment: "node",
  },
});
