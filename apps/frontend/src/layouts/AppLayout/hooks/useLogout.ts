import { useState } from "react";
import { useAuth } from "@clerk/react";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { disposeRealtimeConnections } from "@/realtime/realtimeConnections.ts";
import { clearOutboxes, countOutboxes } from "@/sync/outbox.ts";
import { disposeTaskSyncRegistries } from "@/sync/taskSyncRegistries.ts";
import { forgetLastWorkspace } from "@/utils/lastWorkspace.ts";

export const useLogout = () => {
  const { userId, signOut } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [isSigningOut, setIsSigningOut] = useState(false);
  // ログアウトしてよいか確かめている間の、未送信の変更の数
  const [unsentCount, setUnsentCount] = useState(0);

  const logout = async () => {
    setUnsentCount(0);
    setIsSigningOut(true);
    try {
      await signOut({ redirectUrl: "/login" });
    } catch {
      showSnackbar({
        status: "error",
        message: "ログアウトできませんでした。時間をおいて再度お試しください。",
      });
      return;
    } finally {
      setIsSigningOut(false);
    }
    if (userId) {
      forgetLastWorkspace(userId);
      // 送信を止めてから、全チームの未送信の変更を消す。
      // オフラインなどでログアウトできなかったときに変更を失わないよう、ログアウトした後に消す
      disposeRealtimeConnections();
      disposeTaskSyncRegistries();
      await clearOutboxes(userId);
    }
  };

  // 未送信の変更があれば、ログアウトする前に知らせる
  const requestLogout = async () => {
    const count = userId ? await countOutboxes(userId) : 0;
    if (count > 0) {
      setUnsentCount(count);
    } else {
      await logout();
    }
  };

  return {
    requestLogout,
    logout,
    cancelLogout: () => setUnsentCount(0),
    unsentCount,
    isSigningOut,
  };
};
