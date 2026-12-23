import { useEffect } from "react";
import { useAuth, useClerk, useUser } from "@clerk/react";
import { RouterProvider } from "@tanstack/react-router";
import { LoadingPage } from "./pages/LoadingPage/index.tsx";
import { router } from "./router.ts";

export const App = () => {
  const { status } = useClerk();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const hasNickname = Boolean(user?.firstName);
  const isAuthFailed = status === "error";

  useEffect(() => {
    if (isLoaded || isAuthFailed) {
      void router.invalidate();
    }
  }, [isLoaded, isSignedIn, hasNickname, isAuthFailed]);

  if (status === "loading") {
    return <LoadingPage />;
  }

  return (
    <RouterProvider
      router={router}
      context={{ isSignedIn: isSignedIn ?? false, hasNickname, isAuthFailed }}
    />
  );
};
