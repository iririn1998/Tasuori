import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/react";
import { router } from "@/router.ts";
import type { RouterContext } from "@/routes/__root.tsx";

export const useRouterAuthContext = (): RouterContext => {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const hasNickname = Boolean(user?.firstName);

  useEffect(() => {
    if (isLoaded) {
      void router.invalidate();
    }
  }, [isLoaded, isSignedIn, hasNickname]);

  return { isSignedIn: isSignedIn ?? false, hasNickname };
};
