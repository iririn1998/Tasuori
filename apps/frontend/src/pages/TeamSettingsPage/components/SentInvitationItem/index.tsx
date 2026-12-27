import { useState, type Ref } from "react";
import type { SentInvitation } from "@/api/members.ts";
import { Button } from "@/ui/Button/index.tsx";
import { ConfirmDialog } from "@/ui/ConfirmDialog/index.tsx";
import { formatInvitationExpiry } from "@/utils/formatInvitationExpiry.ts";
import { useCancelInvitation } from "../../hooks/useCancelInvitation.ts";
import styles from "./index.module.css";

type SentInvitationItemProps = {
  workspaceId: string;
  invitation: SentInvitation;
  cancelButtonRef: Ref<HTMLButtonElement>;
};

export const SentInvitationItem = ({
  workspaceId,
  invitation: { id, emailMasked, expiresAt, invitedBy },
  cancelButtonRef,
}: SentInvitationItemProps) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const { cancel, isCanceling } = useCancelInvitation(workspaceId, id);

  return (
    <li className={styles["sent-invitation"]}>
      <div className={styles.detail}>
        <p>{emailMasked}</p>
        <p className={styles.note}>
          {formatInvitationExpiry(expiresAt)}
          {invitedBy.name !== null && `・${invitedBy.name}が招待`}
        </p>
      </div>
      <Button
        ref={cancelButtonRef}
        variant="secondary"
        aria-label={`${emailMasked} への招待を取り消す`}
        isPending={isCanceling}
        onPress={() => setIsConfirming(true)}
      >
        取り消す
      </Button>
      <ConfirmDialog
        title="招待を取り消しますか？"
        confirmLabel="招待を取り消す"
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        onConfirm={() => {
          setIsConfirming(false);
          void cancel();
        }}
      >
        {`${emailMasked} の人は、チームに参加できなくなります。もう一度招待するには、メールアドレスを入力し直す必要があります。`}
      </ConfirmDialog>
    </li>
  );
};
