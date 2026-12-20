import { useId } from "react";
import { useUser } from "@clerk/react";
import Logo from "@/assets/logo.svg?react";
import styles from "./index.module.css";

export const HomePage = () => {
  const headingId = useId();
  const { user } = useUser();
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
        </section>
      </main>
    </div>
  );
};
