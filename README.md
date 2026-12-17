# Tasuori

個人または最大 10 人のチームで使う、PC 向けのタスク管理 Web アプリ。

## 構成

pnpm workspaces の monorepo。各パッケージは使っている技術に合ったツールと設定を自分で持ち、ルートには全パッケージに共通するものだけを置く。

```
apps/
  frontend/   フロントエンド。画面とルーティング（Vite / React / TypeScript / TanStack Router / Storybook）
  backend/    バックエンド。HTTP・WebSocket サーバー（Node.js / Hono）
packages/
  shared/     frontend と backend で共有する型・入力検証・階層処理
```

- 各パッケージのスクリプトは `pnpm -F <パッケージ名> <スクリプト>` で実行する。ルートの `package.json` にはスクリプトを置かない。
- フォーマット（Oxfmt）・lint（Oxlint）・型チェック（tsc）は各パッケージで行う。lint の設定は各パッケージの `.oxlintrc.json` に書く。
- 各パッケージの tsconfig はルートの `tsconfig.base.json` を継承する。
- 依存パッケージのバージョンは `pnpm-workspace.yaml` の catalog で一元管理する。
- `packages/shared` はビルドせず TypeScript のソースを公開する。frontend は Vite が、backend は tsdown（開発時は Node.js）が取り込む。
- frontend は SPA で、ルーティングは TanStack Router のファイルベースルーティングで行う。`apps/frontend/src/routes/` に置いたファイルがそのまま画面のパスになる。ルート定義 `src/routeTree.gen.ts` は開発サーバーの起動時とビルド時に自動生成される。手で編集せず、生成されたものをコミットする。
- backend がローカルで使う PostgreSQL と Mailpit は `apps/backend/compose.yaml` で起動する。

## 必要なもの

- Node.js / pnpm（バージョンは `mise.toml` を参照）
- Docker（PostgreSQL と Mailpit の起動に使用）

## セットアップ

```bash
pnpm install
```

```bash
cp apps/backend/.env.example apps/backend/.env
```

```bash
pnpm -F @tasuori/backend db:up
```

## 開発

```bash
pnpm -F @tasuori/frontend -F @tasuori/backend --parallel dev
```

frontend（http://localhost:5173）と backend（http://localhost:3000）を並列に起動する。frontend の開発サーバーは `/api` を backend へ転送する。送信メールは Mailpit（http://localhost:8025）で確認できる。

| スクリプト          | 対象                   | 内容                                      |
| ------------------- | ---------------------- | ----------------------------------------- |
| `dev`               | frontend / backend     | 開発サーバーを起動                        |
| `build`             | frontend / backend     | ビルド                                    |
| `check`             | すべて                 | フォーマット・lint・型チェック            |
| `format`            | すべて                 | フォーマットを適用                        |
| `test`              | すべて                 | テストを実行                              |
| `storybook`         | frontend               | Storybook を起動（http://localhost:6006） |
| `db:up` / `db:down` | backend                | PostgreSQL と Mailpit の起動 / 停止       |

すべてのパッケージでまとめて実行する場合は `pnpm -r <スクリプト>` を使う（例: `pnpm -r check`）。
