import type { TaskActions } from "@/types/workspace.ts";

// タスクの保存と同期が未実装のため、何も変更しない
const actions: TaskActions = {
  addTask: () => {},
  updateTask: () => {},
  deleteTask: () => {},
};

export const useTaskActions = () => actions;
