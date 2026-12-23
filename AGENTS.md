## コメントについて

- コード内のコメントは最小限とする

## 作業場所について

- 指定がない限り main ブランチで作業を行うこと

## コミットについて

- コミットは可能な限り細かく行うこと
- コミットメッセージは、適切な prefix をつけること

## 実装について

- 勝手な憶測で実装を行うのではなく、他と同じような実装を行うようにすること。

### 汎用関数について

- `toSorted` や `Set` など、標準の機能で短く書けるものは標準の機能を使うこと
- 標準の機能では長くなる処理や間違えやすい処理は es-toolkit を使い、同じ機能の関数を自作しないこと
- import 元は `es-toolkit` だけにし、`es-toolkit/compat` は使わないこと

### コマンドについて

- 実装完了後には、以下のコマンドを実行してテスト・Linter・型チェックなどを行うようにし、エラーになっている場合は適切に修正すること。

```
<!-- frontend を変更した場合 -->
pnpm -F frontend build
pnpm -F frontend check
pnpm -F frontend typecheck
pnpm -F frontend test

<!-- backend を変更した場合 -->
pnpm -F backend build
```
