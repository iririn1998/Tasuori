import { useUser } from "@clerk/react";
import { AvatarField } from "./components/AvatarField/index.tsx";
import { NicknameForm } from "./components/NicknameForm/index.tsx";
import styles from "./index.module.css";

export const SettingsPage = () => {
  const { user } = useUser();

  return (
    <div className={styles["settings-page"]}>
      <h1 className={styles.heading}>アカウント設定</h1>
      {/* ログアウト中は user が一時的になくなる */}
      {user && (
        <>
          <AvatarField user={user} />
          <NicknameForm user={user} />
        </>
      )}
    </div>
  );
};
