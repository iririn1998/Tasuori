import { Column as AriaColumn, type ColumnProps as AriaColumnProps } from "react-aria-components";

type ColumnProps = Omit<
  AriaColumnProps,
  "className" | "style" | "width" | "defaultWidth" | "minWidth" | "maxWidth"
> & {
  size?: "xsmall" | "small";
};

export const Column = ({ size, ...props }: ColumnProps) => {
  return <AriaColumn {...props} data-size={size} />;
};
