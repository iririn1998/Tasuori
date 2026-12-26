import { TeamForm } from "./components/TeamForm/index.tsx";
import styles from "./index.module.css";

export const NewTeamPage = () => {
  return (
    <div className={styles["new-team-page"]}>
      <h1 className={styles.heading}>チームを作成</h1>
      <p className={styles.description}>
        チームを作ると、メンバーを招待してタスクを一緒に管理できます。
      </p>
      <TeamForm />
    </div>
  );
};
