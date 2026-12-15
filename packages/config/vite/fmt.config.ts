import type { OxfmtConfig } from "vite-plus/fmt";

// 全パッケージ共通のフォーマット設定（Oxfmt）。ルートの vite.config.ts が読み込む。
export const fmtConfig: OxfmtConfig = {
  ignorePatterns: [],
};
