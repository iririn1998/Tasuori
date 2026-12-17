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

- lint は Oxlint で、各パッケージの `.oxlintrc.json` に書く。全パッケージ共通の rule はルートの `oxlint.base.json` に置き、各パッケージが `extends` する。
- 型チェックは各パッケージが `tsc` で行う。各パッケージの tsconfig はルートの `tsconfig.base.json` を継承する。
- フォーマットは Oxfmt で、リポジトリ全体に対して行う。設定はルートの `.oxfmtrc.json`。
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
pnpm db:up
```

## 開発

```bash
pnpm dev
```

frontend（http://localhost:5173）と backend（http://localhost:3000）を並列に起動する。frontend の開発サーバーは `/api` を backend へ転送する。送信メールは Mailpit（http://localhost:8025）で確認できる。

| コマンド                 | 内容                                      |
| ------------------------ | ----------------------------------------- |
| `pnpm dev`               | frontend と backend の開発サーバーを起動  |
| `pnpm build`             | 全パッケージをビルド                      |
| `pnpm check`             | フォーマット・lint・型チェック            |
| `pnpm test`              | 全パッケージのテストを実行                |
| `pnpm storybook`         | Storybook を起動（http://localhost:6006） |
| `pnpm db:up` / `db:down` | PostgreSQL と Mailpit の起動 / 停止       |

特定のパッケージだけで実行する場合は `pnpm --filter <パッケージ名> <スクリプト>` を使う（例: `pnpm --filter @tasuori/backend dev`）。
