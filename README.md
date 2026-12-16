# Tasuori

個人または最大 10 人のチームで使う、PC 向けのタスク管理 Web アプリ。

## 構成

pnpm workspaces の monorepo。ツールチェーンは [Vite+](https://viteplus.dev/)（`vp`）で統一している。

```
apps/
  frontend/   フロントエンド。画面とルーティング（Vite / React / TypeScript / Storybook）
  backend/    バックエンド。HTTP・WebSocket サーバー（Node.js / Hono）
packages/
  shared/     frontend と backend で共有する型・入力検証・階層処理
  config/     共通設定（tsconfig のベース、lint / fmt の設定）
```

- lint / fmt の設定は `packages/config/vite/` に置き、ルートの `vite.config.ts` が読み込む。どのパッケージにどの設定を当てるかはルートの `overrides` で指定する。
- 各パッケージの tsconfig は `@tasuori/config/tsconfig/base.json`（Node.js で動く設定ファイル用は `node.json`）を継承する。
- 依存パッケージのバージョンは `pnpm-workspace.yaml` の catalog で一元管理する。
- `packages/shared` はビルドせず TypeScript のソースを公開する。frontend は Vite が、backend は `vp pack` が取り込む。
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

```bash
pnpm db:migrate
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
| `pnpm db:migrate`        | DB にマイグレーションを適用               |
| `pnpm db:generate`       | スキーマ変更からマイグレーションを生成    |

特定のパッケージだけで実行する場合は `vp run --filter <パッケージ名> <スクリプト>` を使う（例: `vp run --filter @tasuori/backend dev`）。

## バックエンド

`apps/backend` は 1 つのプロセスで REST API（Hono）と同期サーバー（Hocuspocus / Yjs）を提供する。

| パス                 | 内容                                                                    |
| -------------------- | ----------------------------------------------------------------------- |
| `/api/auth/*`        | 登録・メール確認・ログイン / ログアウト・パスワード再設定・プロフィール |
| `/api/workspaces/*`  | チームの作成・変更・削除、メンバー、招待の送信と取り消し                |
| `/api/invitations/*` | 招待内容の確認と承諾                                                    |
| `/api/sync`          | WebSocket。タスク一覧（`ws:{workspaceId}:main`）と説明文の同期          |

- 認証はセッション Cookie（HttpOnly）。更新系の API と WebSocket 接続は Origin を確認する。
- タスク番号はサーバーが CRDT ドキュメントを保存するときに採番し、`displayId` として書き戻す。保存が終わると同期中の接続に `saved` メッセージを送る。
- 共有する型・入力検証・階層の処理は `packages/shared` にある。
- DB スキーマは `apps/backend/src/db/schema.ts`。変更したら `pnpm db:generate` でマイグレーション（`apps/backend/drizzle/`）を作る。
- テストは PGlite（インメモリの PostgreSQL）で動くので、`pnpm test` に Docker は要らない。PGlite ではトランザクションが並行しないため、ロックの競合を確かめるテスト（`apps/backend/src/workspaces/concurrency.test.ts`）は `TEST_DATABASE_URL` を設定したときだけ動く（CI では PostgreSQL のサービスを立てて動かす）。使い捨てのデータベースを作って消すので、作成権限のあるユーザーを指定する。

```bash
TEST_DATABASE_URL=postgres://tasuori:tasuori@localhost:5432/tasuori pnpm test
```
