import { Link as AriaLink, type LinkProps as AriaLinkProps } from "react-aria-components";
import styles from "./index.module.css";

type LinkProps = Omit<AriaLinkProps, "className" | "style">;

export const Link = (props: LinkProps) => {
  return <AriaLink {...props} className={styles.link} />;
};
