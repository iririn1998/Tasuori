import { Link as AriaLink, type LinkProps as AriaLinkProps } from "react-aria-components";
import styles from "./index.module.css";

type TextLinkProps = Omit<AriaLinkProps, "className" | "style">;

export const TextLink = (props: TextLinkProps) => {
  return <AriaLink {...props} className={styles.link} />;
};
