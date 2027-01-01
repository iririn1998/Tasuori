import type { AnyRouter } from "@tanstack/react-router";
import { isEqual } from "es-toolkit";
import type { ClientMessage } from "./openRealtimeSocket.ts";
import { presenceStore } from "./presenceStore.ts";

const readViewing = (router: AnyRouter) => {
  const { workspaceId = null, taskId = null } = router.state.matches.at(-1)?.params ?? {};
  return { workspaceId, taskId };
};

// 開いているチームとタスクを、画面を移るたびにサーバーへ伝える
export const createViewingReporter = (
  router: AnyRouter,
  send: (message: ClientMessage) => void,
) => {
  let viewing = readViewing(router);

  const report = () => {
    const previous = viewing;
    viewing = readViewing(router);
    // 前に開いていたチームの一覧を、戻ってきたときに出さない
    if (viewing.workspaceId !== previous.workspaceId) {
      presenceStore.clear();
    }
    send({ type: "viewing", ...viewing });
  };

  const unsubscribe = router.subscribe("onResolved", () => {
    // 絞り込みなど、URL のほかの部分だけが変わったときは送らない
    if (!isEqual(readViewing(router), viewing)) {
      report();
    }
  });

  return { report, dispose: unsubscribe };
};
