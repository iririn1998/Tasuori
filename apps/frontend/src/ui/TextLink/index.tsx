import type { ElementType } from "react";
import type { PolymorphicProps } from "../polymorphic.ts";
import styles from "./index.module.css";

export const TextLink = <T extends ElementType = "a">({ as, ...props }: PolymorphicProps<T>) => {
  const Component: ElementType = as ?? "a";
  return <Component {...props} className={styles.link} />;
};
