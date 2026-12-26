import { TextLink } from "@/ui/TextLink/index.tsx";
import styles from "./index.module.css";

export const TeamNotFoundPage = () => {
  return (
    <div className={styles["team-not-found-page"]}>
      <h1 className={styles.heading}>チームが見つかりません</h1>
      <p>チームが削除されたか、チームに参加していない可能性があります。</p>
      <TextLink to="/">ホームに戻る</TextLink>
    </div>
  );
};
