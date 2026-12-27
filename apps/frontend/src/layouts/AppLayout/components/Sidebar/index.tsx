import { useAuth, useUser } from "@clerk/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { ListTodoIcon, LogOutIcon, SettingsIcon, UserRoundIcon } from "lucide-react";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import Logo from "@/assets/logo.svg?react";
import { IconButton } from "@/ui/IconButton/index.tsx";
import { findStartWorkspace } from "@/utils/lastWorkspace.ts";
import { useLastWorkspaceId } from "../../hooks/useLastWorkspaceId.ts";
import { useLogout } from "../../hooks/useLogout.ts";
import { SyncStatus } from "../SyncStatus/index.tsx";
import { TeamSwitcher } from "../TeamSwitcher/index.tsx";
import styles from "./index.module.css";

// 絞り込み中も選択中と示し、詳細画面ではどちらも選択中にしない
const activeOptions = { exact: true, includeSearch: false };

export const Sidebar = ({ id }: { id?: string }) => {
  const { userId } = useAuth();
  const { user } = useUser();
  const { logout, isSigningOut } = useLogout();
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const workspaceId = useParams({ strict: false, select: (params) => params.workspaceId });
  const lastWorkspaceId = useLastWorkspaceId(userId);
  // 設定などの URL にチームがない画面では、/ を開いたときに移るチームを出したままにする
  // 所属していないチームの URL では、チームの中の項目を出さない
  const workspace =
    workspaceId === undefined
      ? findStartWorkspace(workspaces, lastWorkspaceId)
      : workspaces.find(({ id }) => id === workspaceId);
  const nickname = user?.firstName;
  const email = user?.primaryEmailAddress?.emailAddress;

  // ログアウト中は user が一時的になくなるため、user がないだけではエラーにしない
  if (user && !nickname) {
    throw new Error("ユーザー名が設定されていません。");
  }

  return (
    <header id={id} className={styles["app-sidebar"]}>
      <Logo className={styles.logo} />
      <TeamSwitcher workspaces={workspaces} current={workspace} />
      {workspace && (
        <nav aria-label="表示対象" className={styles["sidebar-nav"]}>
          <Link
            to="/teams/$workspaceId/my-tasks"
            params={{ workspaceId: workspace.id }}
            activeOptions={activeOptions}
            className={styles["sidebar-link"]}
          >
            <UserRoundIcon aria-hidden className={styles.icon} />
            マイタスク
          </Link>
          <Link
            to="/teams/$workspaceId/tasks"
            params={{ workspaceId: workspace.id }}
            activeOptions={activeOptions}
            className={styles["sidebar-link"]}
          >
            <ListTodoIcon aria-hidden className={styles.icon} />
            全タスク
          </Link>
        </nav>
      )}
      <div className={styles.footer}>
        {workspace && <SyncStatus workspaceId={workspace.id} />}
        <Link to="/settings" activeOptions={activeOptions} className={styles["sidebar-link"]}>
          <SettingsIcon aria-hidden className={styles.icon} />
          設定
        </Link>
        <div className={styles["sidebar-account"]}>
          {user && <img src={user.imageUrl} alt="" className={styles.avatar} />}
          <div className={styles.identity}>
            {nickname && <p className={styles.nickname}>{nickname}</p>}
            {email && <p className={styles.email}>{email}</p>}
          </div>
          <IconButton
            icon={LogOutIcon}
            aria-label="ログアウト"
            variant="tertiary"
            isPending={isSigningOut}
            onPress={() => void logout()}
          />
        </div>
      </div>
    </header>
  );
};
