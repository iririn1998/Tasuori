import { defineConfig } from "vite-plus";
import { fmt, lint, nodeLint, reactLint } from "@tasuori/config/vite";

// ワークスペース全体の lint / fmt / check 設定。設定の中身は packages/config/vite.ts にある。
// `vp check` などはルートの設定だけを使うため、どのパッケージにどの設定を当てるかはここの overrides で指定する。
// https://viteplus.dev/guide/monorepo
export default defineConfig({
  fmt,
  lint: {
    ...lint,
    overrides: [
      { files: ["apps/frontend/**"], ...reactLint },
      { files: ["apps/backend/**"], ...nodeLint },
    ],
  },
});
