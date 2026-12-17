import { defineConfig, lazyPlugins } from "vite-plus";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

// lint / fmt はワークスペースルートの vite.config.ts（設定の中身は packages/config）で管理する
// https://viteplus.dev/config/
export default defineConfig({
  plugins: lazyPlugins(() => [
    // src/routes/ から src/routeTree.gen.ts を生成し、ルートごとにコードを分割する。
    // react() より前に置かないと、生成とコード分割が動かない
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ]),
  server: {
    // 開発時は API を同一オリジンとして扱い、Cookie 認証をそのまま使えるようにする
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
  test: {
    environment: "happy-dom",
    globals: true,
  },
});
