import type { ComponentPropsWithRef, ElementType } from "react";

export type PolymorphicProps<T extends ElementType> = Omit<
  ComponentPropsWithRef<T>,
  "as" | "className" | "style"
> & {
  as?: T;
};
