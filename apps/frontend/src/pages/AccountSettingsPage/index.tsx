import { AvatarField } from "./components/AvatarField/index.tsx";
import { NicknameForm } from "./components/NicknameForm/index.tsx";
import styles from "./index.module.css";

export const AccountSettingsPage = () => {
  return (
    <div className={styles["account-settings-page"]}>
      <h1 className={styles.heading}>ユーザー情報の変更</h1>
      <div className={styles.content}>
        <AvatarField />
        <NicknameForm />
      </div>
    </div>
  );
};
