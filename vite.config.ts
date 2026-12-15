import { defineConfig } from "vite-plus";

// ワークスペース全体の lint / fmt / check 設定。
// `vp check` などはルートの設定だけを使うため、パッケージごとの差分は overrides で指定する。
// https://viteplus.dev/guide/monorepo
export default defineConfig({
  fmt: {
    ignorePatterns: [],
  },
  lint: {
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
    overrides: [
      {
        files: ["apps/frontend/**"],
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
      },
      {
        files: ["apps/backend/**"],
        env: {
          node: true,
        },
      },
    ],
  },
});
