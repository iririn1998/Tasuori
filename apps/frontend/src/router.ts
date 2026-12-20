import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen.ts";

export const router = createRouter({ routeTree, context: { isSignedIn: false } });

declare module "@tanstack/react-router" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- ライブラリ側の型に宣言をマージするため、type ではなく interface にする必要がある
  interface Register {
    router: typeof router;
  }
}
