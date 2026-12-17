import type { OxfmtConfig } from "vite-plus/fmt";

// 全パッケージ共通のフォーマット設定（Oxfmt）。ルートの vite.config.ts が読み込む。
export const fmtConfig: OxfmtConfig = {
  // TanStack Router が生成するルート定義。生成のたびに上書きされるため対象外にする
  ignorePatterns: ["**/routeTree.gen.ts"],
};
