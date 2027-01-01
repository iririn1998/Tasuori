import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/react";
import { queryClient } from "@/queryClient.ts";
import { disposeRealtimeConnections } from "@/realtime/realtimeConnections.ts";
import { router } from "@/router.ts";
import type { RouterContext } from "@/routes/__root.tsx";
import { disposeTaskSyncRegistries } from "@/sync/taskSyncRegistries.ts";

export const useRouterAuthContext = (): RouterContext => {
  const { isLoaded, userId } = useAuth();
  const { user } = useUser();
  const hasNickname = Boolean(user?.firstName);

  useEffect(() => {
    if (isLoaded) {
      // 別のタブでのログアウトやセッション切れも含め、次にログインする人へ前の人のデータを見せず、
      // 前の人の変更を送らない。未送信の変更は端末に残し、同じ人がログインし直したら送る
      if (!userId) {
        disposeRealtimeConnections();
        queryClient.clear();
        disposeTaskSyncRegistries();
      }
      void router.invalidate();
    }
  }, [isLoaded, userId, hasNickname]);

  return { userId: userId ?? null, hasNickname };
};
