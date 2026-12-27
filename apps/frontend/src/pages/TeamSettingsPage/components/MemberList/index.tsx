import { useId } from "react";
import { useUser } from "@clerk/react";
import { UserRoundIcon } from "lucide-react";
import type { Profile } from "@/api/members.ts";
import styles from "./index.module.css";

type MemberListProps = {
  members: Profile[];
};

export const MemberList = ({ members }: MemberListProps) => {
  const headingId = useId();
  const { user } = useUser();

  return (
    <section aria-labelledby={headingId} className={styles["member-section"]}>
      <h2 id={headingId} className={styles.heading}>
        メンバー
      </h2>
      <ul className={styles.list}>
        {members.map(({ userId, name, imageUrl }) => (
          <li key={userId} className={styles.item}>
            {imageUrl === null ? (
              <UserRoundIcon aria-hidden className={styles.avatar} />
            ) : (
              <img src={imageUrl} alt="" className={styles.avatar} />
            )}
            <span className={styles.name}>
              {name ?? "削除されたユーザー"}
              {userId === user?.id && "（自分）"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
