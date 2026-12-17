import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import "destyle.css";
import { routeTree } from "./routeTree.gen.ts";

const router = createRouter({ routeTree });

// ルーターの型を登録し、<Link> や useParams などでルートのパスと params に型が付くようにする
declare module "@tanstack/react-router" {
  // ライブラリ側の型に宣言をマージするため、type ではなく interface にする必要がある
  // oxlint-disable-next-line typescript/consistent-type-definitions
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
