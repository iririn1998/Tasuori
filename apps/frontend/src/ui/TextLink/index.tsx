import type { ElementType, ReactElement, ReactNode } from "react";
import type { PolymorphicProps } from "../polymorphic.ts";
import styles from "./index.module.css";

type TextLinkRenderProps = {
  className: string;
  children?: ReactNode;
};

type TextLinkImplProps = {
  as?: ElementType;
  render?: (props: TextLinkRenderProps) => ReactElement;
  children?: ReactNode;
};

export const TextLink = <T extends ElementType = "a">(
  props: PolymorphicProps<T, TextLinkRenderProps>,
) => {
  const { as: Component = "a", render, ...rest } = props as TextLinkImplProps;
  if (render !== undefined) {
    return render({ ...rest, className: styles.link });
  }
  return <Component {...rest} className={styles.link} />;
};
