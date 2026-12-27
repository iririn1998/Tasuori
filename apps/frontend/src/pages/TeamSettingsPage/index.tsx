import { useSuspenseQuery } from "@tanstack/react-query";
import { membersQuery } from "@/api/membersQuery.ts";
import type { WorkspaceSummary } from "@/api/workspaces.ts";
import { MemberList } from "./components/MemberList/index.tsx";
import { SentInvitations } from "./components/SentInvitations/index.tsx";
import styles from "./index.module.css";

type TeamSettingsPageProps = {
  workspace: WorkspaceSummary;
};

export const TeamSettingsPage = ({ workspace: { id } }: TeamSettingsPageProps) => {
  const {
    data: { members, invitations },
  } = useSuspenseQuery(membersQuery(id));

  return (
    <div className={styles["team-settings-page"]}>
      <h1 className={styles.heading}>チーム設定</h1>
      <MemberList members={members} />
      <SentInvitations workspaceId={id} invitations={invitations} />
    </div>
  );
};
