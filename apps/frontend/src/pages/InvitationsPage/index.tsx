import { InvitationList } from "@/components/InvitationList/index.tsx";
import styles from "./index.module.css";

export const InvitationsPage = () => {
  return (
    <div className={styles["invitations-page"]}>
      <h1 className={styles.heading}>届いた招待</h1>
      <InvitationList />
    </div>
  );
};
