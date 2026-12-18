import { createLink, type LinkComponent } from "@tanstack/react-router";
import type { ComponentPropsWithRef } from "react";
import styles from "./index.module.css";

type AnchorProps = Omit<ComponentPropsWithRef<"a">, "className" | "style">;

const Anchor = (props: AnchorProps) => {
  return <a {...props} className={styles["text-link"]} />;
};

const AnchorLink = createLink(Anchor);

export const TextLink: LinkComponent<typeof Anchor> = (props) => {
  return <AnchorLink {...props} />;
};
