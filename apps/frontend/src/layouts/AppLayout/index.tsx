import { useId, type CSSProperties } from "react";
import { Outlet } from "@tanstack/react-router";
import { TaskSyncProvider } from "@/providers/TaskSyncProvider/index.tsx";
import { Sidebar } from "./components/Sidebar/index.tsx";
import { MAX_SIDEBAR_WIDTH, MIN_SIDEBAR_WIDTH, useSidebarWidth } from "./hooks/useSidebarWidth.ts";
import styles from "./index.module.css";

type AppLayoutProps = {
  userId: string;
};

export const AppLayout = ({ userId }: AppLayoutProps) => {
  const sidebarId = useId();
  const { width, isResizing, handlePointerDown, handleKeyDown, handleDoubleClick } =
    useSidebarWidth();

  return (
    <TaskSyncProvider userId={userId}>
      <div
        className={styles["app-layout"]}
        style={{ "--sidebar-width": `${width}px` } as CSSProperties}
        data-resizing={isResizing || undefined}
      >
        <div className={styles.sidebar}>
          <Sidebar id={sidebarId} />
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="サイドバーの幅を調整"
            aria-controls={sidebarId}
            aria-valuemin={MIN_SIDEBAR_WIDTH}
            aria-valuemax={MAX_SIDEBAR_WIDTH}
            aria-valuenow={width}
            tabIndex={0}
            data-resizing={isResizing || undefined}
            className={styles["resize-handle"]}
            onPointerDown={handlePointerDown}
            onKeyDown={handleKeyDown}
            onDoubleClick={handleDoubleClick}
          />
        </div>
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </TaskSyncProvider>
  );
};
