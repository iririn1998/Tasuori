// apps/frontend と apps/backend で共有する型・入力検証・階層処理を置くパッケージ。
// ビルドせず TypeScript のソースをそのまま公開し、利用側（Vite / tsdown / Node.js）で変換する。

/** タスクの状態（仕様書 07 タスクの内部データ） */
export const TASK_STATUSES = ["backlog", "todo", "in_progress", "done", "canceled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** タスクの優先度（仕様書 07 タスクの内部データ） */
export const TASK_PRIORITIES = ["urgent", "high", "medium", "low", "none"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
