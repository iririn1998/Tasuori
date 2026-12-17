import type { OxlintOverride } from "vite-plus/lint";

// TanStack Router のルートファイル（src/routes/）に当てる lint 設定。対象はルートの vite.config.ts の overrides で指定する。
export const routerLintConfig: Omit<OxlintOverride, "files"> = {
  // overrides の rule 設定は、その override 自身が plugin を指定していないと反映されない
  plugins: ["react"],
  rules: {
    // ルートファイルは画面のコンポーネントと一緒に `Route` を export するため、この rule に引っかかる。
    // ルートファイルの HMR は @tanstack/router-plugin が差し込むコードで行われるので、無効にしてよい
    "react/only-export-components": "off",
  },
};
