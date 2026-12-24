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
import styles from "./index.module.css";

type SelectionMode = "single" | "multiple";

export type SelectItem<T extends string = string> = {
  id: T;
  label: string;
};

type SelectionValue<T extends string, M extends SelectionMode> = M extends "multiple" ? T[] : T;

type AriaProps<M extends SelectionMode> = AriaSelectProps<SelectItem, M>;

type SelectProps<T extends string, M extends SelectionMode> = Omit<
  AriaProps<M>,
  "children" | "className" | "onChange" | "style" | "value"
> & {
  label: string;
  items: SelectItem<T>[];
  value?: SelectionValue<T, M>;
  onChange?: (value: SelectionValue<T, M>) => void;
};

export const Select = <T extends string, M extends SelectionMode = "single">({
  label,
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
      className={styles["ui-select"]}
    >
      <Button className={styles.trigger}>
        <Label className={styles.label}>{label}</Label>
        <SelectValue className={styles.value}>
          {({ defaultChildren, isPlaceholder, selectedText }) =>
            isPlaceholder ? defaultChildren : selectedText
          }
        </SelectValue>
        <ChevronDownIcon aria-hidden className={styles.icon} />
      </Button>
      <Popover className={styles["select-popover"]}>
        <ListBox items={items} className={styles.list}>
          {(item) => (
            <ListBoxItem textValue={item.label} className={styles.option}>
              <CheckIcon aria-hidden className={styles.check} />
              {item.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
};
