import { createRouter } from "@tanstack/react-router";
import { InternalServerErrorPage } from "./pages/InternalServerErrorPage/index.tsx";
import type { TaskListState } from "./types/taskListState.ts";
import { routeTree } from "./routeTree.gen.ts";

export const router = createRouter({
  routeTree,
  context: { isSignedIn: false, hasNickname: false },
  defaultErrorComponent: InternalServerErrorPage,
});

declare module "@tanstack/react-router" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- ライブラリ側の型に宣言をマージするため、type ではなく interface にする必要がある
  interface Register {
    router: typeof router;
  }

  // oxlint-disable-next-line typescript/consistent-type-definitions -- 同上
  interface HistoryState {
    taskList?: TaskListState;
  }
}
