import type { ComponentPropsWithRef, ElementType } from "react";

// oxlint-disable-next-line typescript/consistent-type-definitions -- 利用側から宣言をマージして登録するため、type ではなく interface にする必要がある
export interface PolymorphicRegistry {}

type RegisteredProps<
  T extends ElementType,
  TEntry = PolymorphicRegistry[keyof PolymorphicRegistry],
> = TEntry extends { component: infer TComponent; props: infer TProps }
  ? [T] extends [TComponent]
    ? [TComponent] extends [T]
      ? TProps
      : never
    : never
  : never;

type PropsOf<T extends ElementType> = [RegisteredProps<T>] extends [never]
  ? ComponentPropsWithRef<T>
  : RegisteredProps<T>;

export type PolymorphicProps<T extends ElementType> = Omit<
  PropsOf<T>,
  "as" | "className" | "style"
> & {
  as?: T;
};
