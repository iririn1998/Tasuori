import { useEffect } from "react";
import { useAuth } from "@clerk/react";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router.ts";

export const App = () => {
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    if (isLoaded) {
      void router.invalidate();
    }
  }, [isLoaded, isSignedIn]);

  if (!isLoaded) {
    return null;
  }

  return <RouterProvider router={router} context={{ isSignedIn }} />;
};
