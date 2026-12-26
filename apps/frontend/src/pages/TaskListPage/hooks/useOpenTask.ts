import { useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import type { TaskListState } from "@/types/taskListState.ts";

export const useOpenTask = (to: TaskListState["to"], workspaceId: string) => {
  const router = useRouter();
  const isFocusRestoredRef = useRef(false);
  const [collapsedIds, setCollapsedIds] = useState(
    () => router.state.location.state.taskList?.collapsedIds ?? [],
  );

  // 行はページの effect より後に描画されるため、表の本体に ref として渡して使う
  const restoreFocus = (tableBody: HTMLElement | null) => {
    if (!tableBody || isFocusRestoredRef.current) {
      return;
    }
    isFocusRestoredRef.current = true;
    const openedTaskId = router.state.location.state.taskList?.openedTaskId;
    if (openedTaskId !== undefined) {
      tableBody.querySelector<HTMLElement>(`[data-key="${CSS.escape(openedTaskId)}"]`)?.focus();
    }
  };

  const openTask = (taskId: string) => {
    const { search } = router.state.location;
    const state = { taskList: { to, search, openedTaskId: taskId, collapsedIds } };
    // ブラウザの戻るボタンでも元の表示に戻せるよう、一覧の履歴にも残す
    void router.navigate({ to, params: { workspaceId }, search, state, replace: true });
    void router.navigate({
      to: "/teams/$workspaceId/tasks/$taskId",
      params: { workspaceId, taskId },
      state,
    });
  };

  return { collapsedIds, setCollapsedIds, restoreFocus, openTask };
};
