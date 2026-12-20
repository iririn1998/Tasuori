import { useId } from "react";
import Logo from "@/assets/logo.svg?react";
import { Button } from "@/ui/Button/index.tsx";
import styles from "./index.module.css";

export const InternalServerErrorPage = () => {
  const headingId = useId();

  return (
    <div className={styles["error-page"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        <section className={styles["error-card"]} aria-labelledby={headingId}>
          <h1 id={headingId} className={styles.heading}>
            エラーが発生しました
          </h1>
          <p className={styles.description}>
            ページを表示できませんでした。時間をおいて、ページを再読み込みしてください。
          </p>
          <Button className={styles.reload} onPress={() => window.location.reload()}>
            再読み込み
          </Button>
        </section>
      </main>
    </div>
  );
};
