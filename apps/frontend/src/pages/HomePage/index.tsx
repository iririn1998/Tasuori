import { useId } from "react";
import { useUser } from "@clerk/react";
import Logo from "@/assets/logo.svg?react";
import { Button } from "@/ui/Button/index.tsx";
import { useLogout } from "./hooks/useLogout.ts";
import styles from "./index.module.css";

export const HomePage = () => {
  const headingId = useId();
  const { user } = useUser();
  const { logout, isSigningOut } = useLogout();
  const email = user?.primaryEmailAddress?.emailAddress;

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
