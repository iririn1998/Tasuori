import Logo from "@/assets/logo.svg?react";
import { NicknameForm } from "./components/NicknameForm/index.tsx";
import styles from "./index.module.css";

export const AccountSetupPage = () => {
  return (
    <div className={styles["account-setup-page"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        <NicknameForm />
      </main>
    </div>
  );
};
