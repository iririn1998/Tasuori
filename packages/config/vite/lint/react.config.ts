import type { OxlintOverride } from "vite-plus/lint";

// React を使うパッケージに当てる lint 設定。対象のパッケージはルートの vite.config.ts の overrides で指定する。
export const reactLintConfig: Omit<OxlintOverride, "files"> = {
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
