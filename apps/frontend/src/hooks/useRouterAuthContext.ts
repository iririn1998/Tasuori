import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/react";
import { queryClient } from "@/queryClient.ts";
import { router } from "@/router.ts";
import type { RouterContext } from "@/routes/__root.tsx";

export const useRouterAuthContext = (): RouterContext => {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const hasNickname = Boolean(user?.firstName);

  useEffect(() => {
    if (isLoaded) {
      // 別のタブでのログアウトも含め、次にログインする人へ前の人のデータを見せない
      if (!isSignedIn) {
        queryClient.clear();
      }
      void router.invalidate();
    }
  }, [isLoaded, isSignedIn, hasNickname]);

  return { isSignedIn: isSignedIn ?? false, hasNickname };
};
