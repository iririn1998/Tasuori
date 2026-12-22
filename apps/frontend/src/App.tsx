import { useEffect } from "react";
import { useAuth, useClerk, useUser } from "@clerk/react";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router.ts";

export const App = () => {
  const { status } = useClerk();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const hasNickname = Boolean(user?.firstName);
  const isAuthFailed = status === "error";

  useEffect(() => {
    if (isLoaded) {
      void router.invalidate();
    }
  }, [isLoaded, isSignedIn, hasNickname]);

  if (!isLoaded && !isAuthFailed) {
    return null;
  }

  return (
    <RouterProvider
      router={router}
      context={{ isSignedIn: isSignedIn ?? false, hasNickname, isAuthFailed }}
    />
  );
};
