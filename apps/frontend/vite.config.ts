import { defineConfig, lazyPlugins } from "vite-plus";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";

// lint / fmt はワークスペースルートの vite.config.ts（設定の中身は packages/config）で管理する
// https://viteplus.dev/config/
export default defineConfig({
  plugins: lazyPlugins(() => [react(), babel({ presets: [reactCompilerPreset()] })]),
  server: {
    // 開発時は API を同一オリジンとして扱い、Cookie 認証をそのまま使えるようにする。
    // 同期（/api/sync）は WebSocket なので ws: true で Upgrade も転送する
    proxy: {
      "/api": { target: "http://localhost:3000", ws: true },
    },
  },
  test: {
    environment: "happy-dom",
    globals: true,
  },
});
