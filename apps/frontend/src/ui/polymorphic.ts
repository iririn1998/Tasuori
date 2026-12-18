import type { LinkComponent, LinkComponentProps } from "@tanstack/react-router";
import type { ComponentPropsWithRef, ElementType } from "react";

type PropsOf<T extends ElementType> =
  T extends LinkComponent<infer TComp> ? LinkComponentProps<TComp> : ComponentPropsWithRef<T>;

export type PolymorphicProps<T extends ElementType> = Omit<
  PropsOf<T>,
  "as" | "className" | "style"
> & {
  as?: T;
};
