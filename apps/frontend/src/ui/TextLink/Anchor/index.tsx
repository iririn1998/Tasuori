import type { ComponentPropsWithRef } from "react";
import styles from "./index.module.css";

type AnchorProps = Omit<ComponentPropsWithRef<"a">, "className" | "style">;

export const Anchor = (props: AnchorProps) => {
  return <a {...props} className={styles["text-link"]} />;
};
