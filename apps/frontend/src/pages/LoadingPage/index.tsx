import { ProgressBar } from "react-aria-components";
import Loading from "@/assets/loading.svg?react";
import styles from "./index.module.css";

export const LoadingPage = () => {
  return (
    <main className={styles["loading-page"]}>
      <ProgressBar isIndeterminate aria-label="読み込み中" className={styles.indicator}>
        <Loading aria-hidden className={styles.mark} />
      </ProgressBar>
    </main>
  );
};
