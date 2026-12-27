import { useAuth, useUser } from "@clerk/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { ListTodoIcon, SettingsIcon, UserRoundIcon, UsersRoundIcon } from "lucide-react";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import Logo from "@/assets/logo.svg?react";
import { findStartWorkspace } from "@/utils/lastWorkspace.ts";
import { useLastWorkspaceId } from "../../hooks/useLastWorkspaceId.ts";
import { InvitationsLink } from "../InvitationsLink/index.tsx";
import { LogoutButton } from "../LogoutButton/index.tsx";
import { SidebarLink } from "../SidebarLink/index.tsx";
import { SyncStatus } from "../SyncStatus/index.tsx";
import { TeamSwitcher } from "../TeamSwitcher/index.tsx";
import styles from "./index.module.css";

export const Sidebar = ({ id }: { id?: string }) => {
  const { userId } = useAuth();
  const { user } = useUser();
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
          <SidebarLink
            to="/teams/$workspaceId/my-tasks"
            params={{ workspaceId: workspace.id }}
            icon={UserRoundIcon}
          >
            マイタスク
          </SidebarLink>
          <SidebarLink
            to="/teams/$workspaceId/tasks"
            params={{ workspaceId: workspace.id }}
            icon={ListTodoIcon}
          >
            全タスク
          </SidebarLink>
          <SidebarLink
            to="/teams/$workspaceId/settings"
            params={{ workspaceId: workspace.id }}
            icon={UsersRoundIcon}
          >
            チーム設定
          </SidebarLink>
        </nav>
      )}
      <div className={styles.footer}>
        {workspace && <SyncStatus workspaceId={workspace.id} />}
        <div className={styles["sidebar-nav"]}>
          <InvitationsLink />
          <SidebarLink to="/settings" icon={SettingsIcon}>
            アカウント設定
          </SidebarLink>
        </div>
        <div className={styles["sidebar-account"]}>
          {user && <img src={user.imageUrl} alt="" className={styles.avatar} />}
          <div className={styles.identity}>
            {nickname && <p className={styles.nickname}>{nickname}</p>}
            {email && <p className={styles.email}>{email}</p>}
          </div>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
};
