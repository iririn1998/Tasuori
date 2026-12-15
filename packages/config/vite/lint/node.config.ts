import type { OxlintOverride } from "vite-plus/lint";

// Node.js で動くパッケージに当てる lint 設定。対象のパッケージはルートの vite.config.ts の overrides で指定する。
export const nodeLintConfig: Omit<OxlintOverride, "files"> = {
  env: {
    node: true,
  },
};
