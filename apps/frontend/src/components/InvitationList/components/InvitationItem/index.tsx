import type { Ref } from "react";
import type { ReceivedInvitation } from "@/api/invitations.ts";
import { Button } from "@/ui/Button/index.tsx";
import { formatInvitationExpiry } from "@/utils/formatInvitationExpiry.ts";
import { useInvitationActions } from "../../hooks/useInvitationActions.ts";
import styles from "./index.module.css";

type InvitationItemProps = {
  invitation: ReceivedInvitation;
  // 非表示にする・再表示するボタン。押すと行が別の一覧へ移る
  toggleRef: Ref<HTMLButtonElement>;
};

export const InvitationItem = ({ invitation, toggleRef }: InvitationItemProps) => {
  const { workspace, invitedBy, expiresAt, dismissed } = invitation;
  const { accept, dismiss, restore, pendingAction } = useInvitationActions(invitation);

  return (
    <li className={styles["invitation-item"]}>
      <div className={styles.detail}>
        <p className={styles.team}>{workspace.name}</p>
        <p className={styles.note}>
          {formatInvitationExpiry(expiresAt)}
          {invitedBy.name !== null && `・${invitedBy.name}が招待`}
        </p>
      </div>
      <div className={styles.actions}>
        {dismissed ? (
          <Button
            ref={toggleRef}
            variant="tertiary"
            aria-label={`${workspace.name}の招待を再表示する`}
            isPending={pendingAction === "restore"}
            onPress={() => void restore()}
          >
            再表示する
          </Button>
        ) : (
          <>
            <Button
              aria-label={`${workspace.name}に参加する`}
              isPending={pendingAction === "accept"}
              isDisabled={pendingAction === "dismiss"}
              onPress={() => void accept()}
            >
              参加する
            </Button>
            <Button
              ref={toggleRef}
              variant="tertiary"
              aria-label={`${workspace.name}の招待を非表示にする`}
              isPending={pendingAction === "dismiss"}
              isDisabled={pendingAction === "accept"}
              onPress={() => void dismiss()}
            >
              非表示にする
            </Button>
          </>
        )}
      </div>
    </li>
  );
};
