import { useId, useState } from "react";
import { useAuth, useUser } from "@clerk/react";
import Logo from "@/assets/logo.svg?react";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { Button } from "@/ui/Button/index.tsx";
import styles from "./index.module.css";

export const HomePage = () => {
  const headingId = useId();
  const { signOut } = useAuth();
  const { user } = useUser();
  const { showSnackbar } = useSnackbar();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const email = user?.primaryEmailAddress?.emailAddress;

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

  return (
    <div className={styles["home-page"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        <section className={styles["home-card"]} aria-labelledby={headingId}>
          <h1 id={headingId} className={styles.heading}>
            ホーム
          </h1>
          <p className={styles.description}>
            {email ? `${email} でログイン中です。` : "ログイン中です。"}
          </p>
          <Button className={styles.logout} isPending={isSigningOut} onPress={() => void logout()}>
            ログアウト
          </Button>
        </section>
      </main>
    </div>
  );
};
