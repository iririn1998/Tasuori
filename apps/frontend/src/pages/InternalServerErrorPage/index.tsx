import ServerError from "@/assets/500.svg?react";
import { Button } from "@/ui/Button/index.tsx";
import styles from "./index.module.css";

export const InternalServerErrorPage = () => {
  return (
    <main className={styles["error-page"]}>
      <ServerError aria-hidden className={styles.illustration} />
      <h1 className={styles.heading}>エラーが発生しました</h1>
      <p className={styles.description}>
        ページを表示できませんでした。時間をおいて、ページを再読み込みしてください。
      </p>
      <div className={styles.actions}>
        <Button onPress={() => window.location.reload()}>再読み込み</Button>
        {/* ルーターの外側でも表示されるため、Link ではなく a を使う */}
        <Button as="a" href="/" variant="secondary">
          ホームに戻る
        </Button>
      </div>
    </main>
  );
};
