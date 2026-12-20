import { Outlet } from "@tanstack/react-router";
import { Sidebar } from "./components/Sidebar/index.tsx";
import styles from "./index.module.css";

export const AppLayout = () => {
  return (
    <div className={styles["app-layout"]}>
      <Sidebar />
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
};
