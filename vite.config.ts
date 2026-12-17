import { defineConfig } from "vite-plus";

// lint / fmt の対象から外すファイル
// - routeTree.gen.ts: TanStack Router が生成するルート定義。生成のたびに上書きされる
const ignorePatterns = ["**/routeTree.gen.ts"];

// ワークスペース全体の lint / fmt / check 設定。
// `vp check` などはルートの設定だけを使うため、どのパッケージにどの設定を当てるかはここの overrides で指定する。
// https://viteplus.dev/guide/monorepo
export default defineConfig({
  // フォーマット（Oxfmt）
  fmt: {
    ignorePatterns,
  },
  // lint（Oxlint）。ここに書いた設定は全パッケージに当たる
  lint: {
    ignorePatterns,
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
    // override で rule を変えるときは、その override 自身にも plugins の指定が必要（ないと反映されない）
    overrides: [
      // React を使うパッケージ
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
      // TanStack Router のルートファイル。
      // 画面のコンポーネントと一緒に `Route` を export するため only-export-components に引っかかるが、
      // ルートファイルの HMR は @tanstack/router-plugin が差し込むコードで行われるので、無効にしてよい
      {
        files: ["apps/frontend/src/routes/**"],
        plugins: ["react"],
        rules: {
          "react/only-export-components": "off",
        },
      },
      // Node.js で動くパッケージ
      {
        files: ["apps/backend/**"],
        env: {
          node: true,
        },
      },
    ],
  },
});
