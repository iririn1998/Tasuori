import { useState } from "react";
import { useAuth } from "@clerk/react";
import { useSnackbar } from "@/hooks/useSnackbar.ts";

export const useLogout = () => {
  const { signOut } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const logout = async () => {
    setIsSigningOut(true);
    try {
      await signOut({ redirectUrl: "/login" });
    } catch {
      showSnackbar({
        status: "error",
        message: "ログアウトできませんでした。時間をおいて再度お試しください。",
      });
    } finally {
      setIsSigningOut(false);
    }
  };

  return { logout, isSigningOut };
};
