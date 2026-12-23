import { useClerk } from "@clerk/react";
import { RouterProvider } from "@tanstack/react-router";
import { useRouterAuthContext } from "./hooks/useRouterAuthContext.ts";
import { InternalServerErrorPage } from "./pages/InternalServerErrorPage/index.tsx";
import { LoadingPage } from "./pages/LoadingPage/index.tsx";
import { router } from "./router.ts";

export const App = () => {
  const { status } = useClerk();
  const context = useRouterAuthContext();

  if (status === "loading") {
    return <LoadingPage />;
  }

  if (status === "error") {
    return <InternalServerErrorPage />;
  }

  return <RouterProvider router={router} context={context} />;
};
