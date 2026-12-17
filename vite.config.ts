import { defineConfig } from "vite-plus";
import { fmtConfig } from "@tasuori/config/vite/fmt";
import { baseLintConfig } from "@tasuori/config/vite/lint/base";
import { nodeLintConfig } from "@tasuori/config/vite/lint/node";
import { reactLintConfig } from "@tasuori/config/vite/lint/react";
import { routerLintConfig } from "@tasuori/config/vite/lint/router";

// ワークスペース全体の lint / fmt / check 設定。設定の中身は packages/config/vite/ にある。
// `vp check` などはルートの設定だけを使うため、どのパッケージにどの設定を当てるかはここの overrides で指定する。
// https://viteplus.dev/guide/monorepo
export default defineConfig({
  fmt: fmtConfig,
  lint: {
    ...baseLintConfig,
    overrides: [
      { files: ["apps/frontend/**"], ...reactLintConfig },
      { files: ["apps/frontend/src/routes/**"], ...routerLintConfig },
      { files: ["apps/backend/**"], ...nodeLintConfig },
    ],
  },
});
