import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  type Link,
  type LinkComponentProps,
} from "@tanstack/react-router";
import "destyle.css";
import "./styles/global.css";
import { routeTree } from "./routeTree.gen.ts";

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- ライブラリ側の型に宣言をマージするため、type ではなく interface にする必要がある
  interface Register {
    router: typeof router;
  }
}

declare module "./ui/polymorphic.ts" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- ui 側の型に宣言をマージするため、type ではなく interface にする必要がある
  interface PolymorphicRegistry {
    routerLink: { component: typeof Link; props: LinkComponentProps<"a"> };
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
