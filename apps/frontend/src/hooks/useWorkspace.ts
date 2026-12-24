import type { Workspace } from "@/types/workspace.ts";

// チームの取得とタスクの同期が未実装のため、空のチームを返す
const workspace: Workspace = { idPrefix: "TSK", members: [], tags: [], tasks: [] };

export const useWorkspace = () => workspace;
