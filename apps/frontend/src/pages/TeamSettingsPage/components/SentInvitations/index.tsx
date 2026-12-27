import { useId, useRef } from "react";
import type { SentInvitation } from "@/api/members.ts";
import { SentInvitationItem } from "../SentInvitationItem/index.tsx";
import styles from "./index.module.css";

type SentInvitationsProps = {
  workspaceId: string;
  invitations: SentInvitation[];
};

export const SentInvitations = ({ workspaceId, invitations }: SentInvitationsProps) => {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 取り消しが終わると行ごとボタンが消えるため、フォーカスが残っていれば見出しへ移す
  const keepFocus = (button: HTMLButtonElement) => () => {
    if (button === document.activeElement) {
      headingRef.current?.focus();
    }
  };

  return (
    <section aria-labelledby={headingId} className={styles["sent-invitations"]}>
      <h2 ref={headingRef} id={headingId} tabIndex={-1} className={styles.heading}>
        招待中
      </h2>
      {invitations.length > 0 ? (
        <ul className={styles.list}>
          {invitations.map((invitation) => (
            <SentInvitationItem
              key={invitation.id}
              workspaceId={workspaceId}
              invitation={invitation}
              cancelButtonRef={keepFocus}
            />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>招待中の人はいません。</p>
      )}
    </section>
  );
};
