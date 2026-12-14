# Vite React Template

React アプリを素早く立ち上げるためのプロジェクトテンプレートです。開発・テスト・Lint・フォーマット・ビルドの設定を済ませた最小構成で、ルーティング・状態管理・UI ライブラリなどは含めていません。

## 構成

- React 19 / TypeScript / React Compiler
- [Vite+](https://viteplus.dev/)（Vite / Vitest / Oxlint / Oxfmt を `vp` コマンドに統合）。設定は `vite.config.ts` に集約
- [Storybook](https://storybook.js.org/)
- Happy DOM（テスト環境）/ destyle.css
- [mise](https://mise.jdx.dev/)（Node.js / pnpm のバージョン管理）

## はじめ方

1. GitHub の **Use this template** で新しいリポジトリを作成し、クローンする
2. プロジェクトに合わせて次を変更する
   - `package.json` の `name`
   - `index.html` の `<title>`（英語以外のサイトなら `<html lang>` も）
   - `public/favicon.svg` とこの README
3. セットアップして開発サーバーを起動する

```sh
mise install # mise を使わない場合は mise.toml のバージョンの Node.js / pnpm を用意
pnpm install
pnpm dev
```

## コマンド

| コマンド                            | 内容                                          |
| ----------------------------------- | --------------------------------------------- |
| `pnpm dev`                          | 開発サーバーを起動                            |
| `pnpm build` / `pnpm preview`       | 本番ビルド / ビルド結果のプレビュー           |
| `pnpm check`                        | フォーマット・Lint・型チェックをまとめて実行  |
| `pnpm lint`                         | Lint                                          |
| `pnpm format` / `pnpm format:check` | フォーマット / チェックのみ                   |
| `pnpm test`                         | テストを実行                                  |
| `pnpm storybook`                    | Storybook を起動（http://localhost:6006）     |
| `pnpm build-storybook`              | Storybook を静的ビルド（`storybook-static/`） |

## 依存パッケージ

バージョンはすべて `pnpm-workspace.yaml` の [catalog](https://pnpm.io/catalogs) で管理します（`package.json` 側は `"catalog:"` のみ）。

- 追加: `vp add <package>`（dev は `-D`）。catalog に自動で登録されます
- 更新: catalog のバージョンを書き換えて `vp install`
- 削除: `vp remove <package>`。catalog のエントリも自動で削除されます

Vite+ のグローバル CLI がない場合は `pnpm exec vp add <package>` のように実行してください。

## Storybook

- ストーリーは `src/**/*.stories.tsx` に CSF Factories 形式で書きます（サンプル: `src/App.stories.tsx`）
- 設定は `.storybook/main.ts`（探索パターン・アドオン）と `.storybook/preview.ts`（共通設定）。Vite の設定は `vite.config.ts` がそのまま使われます
- アドオン: `addon-docs`（autodocs / MDX）、`addon-a11y`（アクセシビリティチェック）

> [!NOTE]
> Props 表や Controls の自動生成（docgen）には TypeScript 7.1 以降が必要なため、catalog では `~7.1.1-rc` を指定しています。7.1 の正式版が出れば、この指定のまま依存関係の更新で上がります。
