import { ProgressBar } from "react-aria-components";
import Loading from "@/assets/loading.svg?react";
import styles from "./index.module.css";

export const LoadingPage = () => {
  return (
    <main className={styles["loading-page"]}>
      <ProgressBar isIndeterminate aria-label="読み込み中" className={styles.indicator}>
        <Loading aria-hidden />
        <p className={styles.label}>
          {Array.from("読み込み中...", (character, index) => (
            <span
              key={index}
              className={styles.character}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              {character}
            </span>
          ))}
        </p>
      </ProgressBar>
    </main>
  );
};
