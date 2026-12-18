# Tasuori

個人または最大 10 人のチームで使う、PC 向けのタスク管理 Web アプリ。

## 構成

pnpm workspaces の monorepo。各パッケージは使っている技術に合ったツールと設定を自分で持つ。ルートには、ワークスペースの定義と、依存パッケージ・Node.js・pnpm のバージョン管理だけを置く。

```
apps/
  frontend/   フロントエンド。画面とルーティング（Vite / React / TypeScript / TanStack Router / Storybook）
  backend/    バックエンド。HTTP・WebSocket サーバー（Node.js / Hono）
```

- 各パッケージのスクリプトは `pnpm -F <パッケージ名> <スクリプト>` で実行する。ルートの `package.json` にはスクリプトを置かない。
- フォーマット（Oxfmt）・lint（Oxlint）・型チェック（tsc）は各パッケージで行い、その設定（`oxlint.config.ts`・`tsconfig.json` など）も各パッケージに置く。
- 依存パッケージのバージョンは `pnpm-workspace.yaml` の catalog で一元管理する。
- frontend は SPA で、ルーティングは TanStack Router のファイルベースルーティングで行う。`apps/frontend/src/routes/` に置いたファイルがそのまま画面のパスになる。ルート定義 `src/routeTree.gen.ts` は開発サーバーの起動時とビルド時に自動生成される。手で編集せず、生成されたものをコミットする。
- frontend の共通 UI コンポーネントは `apps/frontend/src/ui/<コンポーネント名>/index.tsx`（スタイルは `index.module.css`、Story は `index.stories.tsx`）に置く。
- frontend の CSS は Stylelint で検査する（設定は `apps/frontend/stylelint.config.ts`）。px・rem・em と色（hex・色名・`rgb()` など）は `src/styles/tokens.css` のデザイントークンにだけ書き、ほかでは `var(--space-8)` や `var(--color-text)` のようにトークンで指定する。フォントは `font: var(--font-body)` のように `font` だけで指定し、`font-size`・`font-weight`・`line-height` などの個別指定はエラーになる。必要な値がなければ、先に `tokens.css` へトークンを追加する。クラス名とセレクタは RSCSS（`@elecdeer/stylelint-rscss`）に従い、コンポーネントは 2 語以上の kebab-case（例: `.ui-button`、TSX では `styles["ui-button"]`）、子要素は `>` 結合子で単一語にし、属性・疑似クラス・子要素・`@media` は CSS Nesting（`stylelint-use-nesting`）でコンポーネント内にネストする。結合子の前の `&` は省略し、`> .element` のように書く。
- frontend で複数の `className` を結合する場合は `clsx` を使う。
- frontend のフォームは TanStack Form で管理し、入力チェックは Valibot のスキーマで行う。スキーマは使うページの `src/pages/<ページ名>/schema/` に置く（例: `src/pages/LoginPage/schema/loginSchema.ts`）。スキーマは `validators: { onDynamic: schema }` と `validationLogic: revalidateLogic()` で渡し、初回は送信時に、送信後は入力のたびに検証する。react-aria-components の `Form` は `validationBehavior="aria"` にし、各項目には `isInvalid` と `errorMessage` で TanStack Form の結果を渡して表示だけを任せる。
- frontend の SVG は `?react` をつけて import すると React コンポーネントとして使える（vite-plugin-svgr）。例: `import Logo from "@/assets/logo.svg?react"`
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
