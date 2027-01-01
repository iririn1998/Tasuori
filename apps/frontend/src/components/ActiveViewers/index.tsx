import { EyeIcon } from "lucide-react";
import type { Member } from "@/types/workspace.ts";
import styles from "./index.module.css";

export const ActiveViewers = ({ viewers }: { viewers: Member[] }) => {
  if (viewers.length === 0) {
    return null;
  }

  return (
    <p className={styles["active-viewers"]}>
      <EyeIcon aria-hidden className={styles.icon} />
      <span className={styles.name}>{viewers[0].name}</span>
      {viewers.length > 1 && `ほか ${viewers.length - 1} 人`}が閲覧中
    </p>
  );
};
