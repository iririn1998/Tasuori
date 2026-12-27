import { useId } from "react";
import { InvitationList } from "@/components/InvitationList/index.tsx";
import { TeamForm } from "./components/TeamForm/index.tsx";
import styles from "./index.module.css";

export const NewTeamPage = () => {
  const invitationsId = useId();
  const newTeamId = useId();

  return (
    <div className={styles["new-team-page"]}>
      <h1 className={styles.heading}>チームを作成</h1>
      <section aria-labelledby={invitationsId} className={styles.section}>
        <h2 id={invitationsId} className={styles.title}>
          届いた招待
        </h2>
        <InvitationList />
      </section>
      <section aria-labelledby={newTeamId} className={styles.section}>
        <h2 id={newTeamId} className={styles.title}>
          新しいチーム
        </h2>
        <p className={styles.description}>
          チームを作ると、メンバーを招待してタスクを一緒に管理できます。
        </p>
        <TeamForm />
      </section>
    </div>
  );
};
