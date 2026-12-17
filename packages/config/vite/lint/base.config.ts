import type { OxlintConfig } from "vite-plus/lint";

// 全パッケージ共通の lint 設定（Oxlint）。ルートの vite.config.ts が lint の土台として読み込む。
// https://viteplus.dev/guide/monorepo#composing-configuration-files
export const baseLintConfig: OxlintConfig = {
  // TanStack Router が生成するルート定義。生成のたびに上書きされるため対象外にする
  ignorePatterns: ["**/routeTree.gen.ts"],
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
