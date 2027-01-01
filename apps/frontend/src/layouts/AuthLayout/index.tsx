import type { ReactNode } from "react";
import Logo from "@/assets/logo.svg?react";
import styles from "./index.module.css";

type AuthLayoutProps = {
  children: ReactNode;
};

export const AuthLayout = ({ children }: AuthLayoutProps) => {
  return (
    <div className={styles["auth-layout"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        {children}
      </main>
    </div>
  );
};
