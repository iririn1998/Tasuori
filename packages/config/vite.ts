import type { OxfmtConfig } from "vite-plus/fmt";
import type { OxlintConfig, OxlintOverride } from "vite-plus/lint";

// ワークスペース共通の fmt / lint 設定。
// ルートの vite.config.ts が読み込み、どのパッケージにどの設定を当てるかはそちらの overrides で決める。
// https://viteplus.dev/guide/monorepo#composing-configuration-files

/** フォーマット設定（Oxfmt） */
export const fmt: OxfmtConfig = {
  ignorePatterns: [],
};

/** 全パッケージ共通の lint 設定（Oxlint） */
export const lint: OxlintConfig = {
  plugins: ["typescript", "oxc"],
  jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
  options: {
    typeAware: true,
    typeCheck: true,
  },
  rules: {
    "prefer-arrow-callback": "error",
    "func-style": ["error", "expression", { allowArrowFunctions: true }],
    "typescript/consistent-type-definitions": ["error", "type"],
    "vite-plus/prefer-vite-plus-imports": "error",
  },
};

/** React を使うパッケージに当てる lint 設定 */
export const reactLint: Omit<OxlintOverride, "files"> = {
  plugins: ["react"],
  rules: {
    "react/function-component-definition": [
      "error",
      {
        namedComponents: "arrow-function",
        unnamedComponents: "arrow-function",
      },
    ],
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { allowConstantExport: true }],
  },
};

/** Node.js で動くパッケージに当てる lint 設定 */
export const nodeLint: Omit<OxlintOverride, "files"> = {
  env: {
    node: true,
  },
};
