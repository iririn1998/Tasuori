import { useId, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { partition } from "es-toolkit";
import { invitationsQuery } from "@/api/invitationsQuery.ts";
import { Button } from "@/ui/Button/index.tsx";
import { InvitationItem } from "./components/InvitationItem/index.tsx";
import styles from "./index.module.css";

// 自分宛ての招待。読み込めなくても、置いた画面のほかの部分は使えるようにする
export const InvitationList = () => {
  const dismissedHeadingId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const {
    data: invitations,
    isError,
    refetch,
  } = useQuery({ ...invitationsQuery, refetchOnMount: "always" });

  // 非表示・再表示にすると行が移ってボタンが消えるため、フォーカスが残っていれば一覧へ移す
  const keepFocus = (button: HTMLButtonElement) => () => {
    if (button === document.activeElement) {
      listRef.current?.focus();
    }
  };

  if (!invitations) {
    return isError ? (
      <div className={styles["invitation-error"]}>
        <p>招待を読み込めませんでした。</p>
        <Button variant="secondary" onPress={() => void refetch()}>
          もう一度読み込む
        </Button>
      </div>
    ) : (
      <p className={styles["invitation-loading"]}>招待を確認しています…</p>
    );
  }

  const [dismissed, active] = partition(invitations, (invitation) => invitation.dismissed);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label="自分宛ての招待"
      tabIndex={-1}
      className={styles["invitation-list"]}
    >
      {active.length > 0 ? (
        <ul className={styles.list}>
          {active.map((invitation) => (
            <InvitationItem key={invitation.id} invitation={invitation} toggleRef={keepFocus} />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          届いている招待はありません。招待されたメールアドレスでログインすると、ここに表示されます。
        </p>
      )}
      {dismissed.length > 0 && (
        <section aria-labelledby={dismissedHeadingId} className={styles.dismissed}>
          <h3 id={dismissedHeadingId} className={styles.heading}>
            非表示にした招待
          </h3>
          <ul className={styles.list}>
            {dismissed.map((invitation) => (
              <InvitationItem key={invitation.id} invitation={invitation} toggleRef={keepFocus} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
