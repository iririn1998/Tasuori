import type { ComponentPropsWithRef } from "react";
import type { LucideIcon } from "lucide-react";
import styles from "./index.module.css";

type AnchorProps = Omit<ComponentPropsWithRef<"a">, "className" | "style"> & {
  icon: LucideIcon;
};

export const Anchor = ({ icon: Icon, children, ...props }: AnchorProps) => {
  return (
    <a {...props} className={styles["sidebar-link"]}>
      <Icon aria-hidden className={styles.icon} />
      {children}
    </a>
  );
};
