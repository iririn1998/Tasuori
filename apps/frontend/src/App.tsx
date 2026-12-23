import { useEffect } from "react";
import { useAuth, useClerk, useUser } from "@clerk/react";
import { RouterProvider } from "@tanstack/react-router";
import { InternalServerErrorPage } from "./pages/InternalServerErrorPage/index.tsx";
import { LoadingPage } from "./pages/LoadingPage/index.tsx";
import { router } from "./router.ts";

export const App = () => {
  const { status } = useClerk();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const hasNickname = Boolean(user?.firstName);

  useEffect(() => {
    if (isLoaded) {
      void router.invalidate();
    }
  }, [isLoaded, isSignedIn, hasNickname]);

  if (status === "loading") {
    return <LoadingPage />;
  }

  if (status === "error") {
    return <InternalServerErrorPage />;
  }

  return (
    <RouterProvider router={router} context={{ isSignedIn: isSignedIn ?? false, hasNickname }} />
  );
};
