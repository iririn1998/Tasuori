import { CheckIcon, ChevronDownIcon } from "lucide-react";
import {
  Button,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
  type SelectProps as AriaSelectProps,
} from "react-aria-components";
import { ItemLabel } from "./ItemLabel/index.tsx";
import styles from "./index.module.css";

type SelectionMode = "single" | "multiple";

export type SelectItem<T extends string = string> = {
  id: T;
  label: string;
  color?: string;
};

type SelectionValue<T extends string, M extends SelectionMode> = M extends "multiple" ? T[] : T;

type AriaProps<M extends SelectionMode> = AriaSelectProps<SelectItem, M>;

type SelectProps<T extends string, M extends SelectionMode> = Omit<
  AriaProps<M>,
  "children" | "className" | "onChange" | "style" | "value"
> & {
  label: string;
  labelPosition?: "side" | "top";
  items: SelectItem<T>[];
  value?: SelectionValue<T, M>;
  onChange?: (value: SelectionValue<T, M>) => void;
};

export const Select = <T extends string, M extends SelectionMode = "single">({
  label,
  labelPosition = "side",
  items,
  value,
  onChange,
  ...props
}: SelectProps<T, M>) => {
  return (
    <AriaSelect
      {...(props as AriaProps<M>)}
      value={value as AriaProps<M>["value"]}
      onChange={onChange as AriaProps<M>["onChange"]}
      data-label-position={labelPosition}
      className={styles["ui-select"]}
    >
      <Label className={styles.label}>{label}</Label>
      <Button className={styles.trigger}>
        <SelectValue<SelectItem> className={styles.value}>
          {({ defaultChildren, isPlaceholder, selectedItems, selectedText }) => {
            if (isPlaceholder) {
              return defaultChildren;
            }
            return selectedItems.some((item) => item?.color)
              ? selectedItems.map((item) => item && <ItemLabel key={item.id} {...item} />)
              : selectedText;
          }}
        </SelectValue>
        <ChevronDownIcon aria-hidden className={styles.icon} />
      </Button>
      <Popover className={styles["select-popover"]}>
        <ListBox items={items} className={styles.list}>
          {(item) => (
            <ListBoxItem textValue={item.label} className={styles.option}>
              <CheckIcon aria-hidden className={styles.check} />
              <ItemLabel {...item} />
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
};
