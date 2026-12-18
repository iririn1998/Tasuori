import type { ComponentPropsWithRef, ElementType, ReactElement } from "react";

export type PolymorphicProps<T extends ElementType, TRenderProps> = Omit<
  ComponentPropsWithRef<T>,
  "as" | "render" | "className" | "style"
> & {
  as?: T;
  render?: (props: TRenderProps) => ReactElement;
};
